import { APP_STATE_KEYS } from '../config/appStateKeys';
import { PRODUCT } from '../config/product';
import {
  appStateRepo,
  existingXpSources,
  insertXpOnce,
  listBlockEntries,
  listHabitChecks,
  listHabits,
  listJournalDays,
  listOccurrencesBetween,
  listTimerSessionFacts,
} from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import { maxHabitCurrentStreakAsOf } from '../domain/habits';
import {
  type ActivityFacts,
  type EventQuest,
  type EventQuestLimits,
  eventWindow,
  measureQuest,
  parseEventQuests,
  type QuestMetric,
  type QuestProgress,
  questProgress,
  questSourceKey,
  type QuestWindow,
  weekWindow,
} from '../domain/questBoard';
import { addDays, toLocalDate, weekStart } from '../domain/time/localDate';
import type { EpochMs, LocalDate } from '../domain/types';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';
import type { IdGenerator } from './ids';
import { fetchLiveEventQuests } from './questBoard/eventQuestApi';

export const EVENT_QUEST_LIMITS: EventQuestLimits = {
  maxXp: PRODUCT.questBoard.maxEventXp,
  maxTarget: PRODUCT.questBoard.maxEventTarget,
  maxTitleLength: PRODUCT.questBoard.maxEventTitleLength,
  maxDescriptionLength: PRODUCT.questBoard.maxEventDescriptionLength,
  maxDays: PRODUCT.questBoard.maxEventDays,
};

export const QUEST_MEASURE = { minSessionSec: PRODUCT.questBoard.minSessionSec };

export interface EventQuestCache {
  fetchedAt: EpochMs;
  quests: EventQuest[];
}

export interface QuestBoardItem {
  /** XP idempotency key, also the quest's identity on the board. */
  key: string;
  kind: 'weekly' | 'event';
  /** Weekly: the config id (`focus_session`…). Event: the server id. */
  id: string;
  metric: QuestMetric;
  xp: number;
  /** Event quests only: the admin's wording. Weekly quests take theirs from `en`. */
  title: string | null;
  description: string | null;
  window: QuestWindow;
  progress: QuestProgress;
}

export interface QuestBoard {
  weekStart: LocalDate;
  weekEndsAt: EpochMs;
  weekly: QuestBoardItem[];
  /** Running and upcoming event quests, the soonest to end first. */
  events: QuestBoardItem[];
}

type QuestSpec = Omit<QuestBoardItem, 'progress'> & { target: number };

async function cachedEventQuests(db: SqlDb): Promise<EventQuest[]> {
  const cache = await appStateRepo.get<EventQuestCache>(db, APP_STATE_KEYS.eventQuests);
  // Parsed again: the limits may have changed since the copy was stored.
  return cache ? parseEventQuests({ quests: cache.quests }, EVENT_QUEST_LIMITS) : [];
}

async function currentSpecs(db: SqlDb, now: EpochMs): Promise<{ week: LocalDate; specs: QuestSpec[] }> {
  const { weekStart: week, window } = weekWindow(toLocalDate(now));
  const weekly = PRODUCT.questBoard.weekly.map(
    (quest): QuestSpec => ({
      key: questSourceKey.weekly(week, quest.id),
      kind: 'weekly',
      id: quest.id,
      metric: quest.metric,
      target: quest.target,
      xp: quest.xp,
      title: null,
      description: null,
      window,
    }),
  );
  const events = (await cachedEventQuests(db))
    .filter((quest) => quest.endsAt > now)
    .map(
      (quest): QuestSpec => ({
        key: questSourceKey.event(quest.id),
        kind: 'event',
        id: quest.id,
        metric: quest.metric,
        target: quest.target,
        xp: quest.xp,
        title: quest.title,
        description: quest.description,
        window: eventWindow(quest),
      }),
    );
  return { week, specs: [...weekly, ...events] };
}

/** Facts for `[from, to)`, never past `now` (the future has no activity yet). Shared with campaigns. */
export async function loadFacts(db: SqlDb, from: EpochMs, to: EpochMs, now: EpochMs, metrics: Set<QuestMetric>): Promise<ActivityFacts> {
  const end = Math.max(from + 1, Math.min(to, now + 1));
  const firstDay = toLocalDate(from);
  const lastDay = toLocalDate(end - 1);
  const [timerSessions, blockEntries, habitChecks, journalDays, whyReadOn] = await Promise.all([
    listTimerSessionFacts(db, from, end),
    listBlockEntries(db, from, now),
    listHabitChecks(db, firstDay, lastDay),
    listJournalDays(db, firstDay, lastDay),
    appStateRepo.get<LocalDate>(db, APP_STATE_KEYS.whyReadOn),
  ]);

  const streakByDay = new Map<LocalDate, number>();
  if (metrics.has('streak_days')) {
    // Same streak as Home: the longest current habit streak, as of the end of each day.
    const weeks = PRODUCT.stats.heatmapWeeks;
    const [habits, occurrences] = await Promise.all([
      listHabits(db),
      listOccurrencesBetween(db, addDays(weekStart(firstDay), -(weeks - 1) * 7), lastDay),
    ]);
    for (let day = firstDay; day <= lastDay; day = addDays(day, 1)) {
      streakByDay.set(day, maxHabitCurrentStreakAsOf(habits, occurrences, day, weeks));
    }
  }
  return { timerSessions, blockEntries, habitChecks, journalDays, whyReadOn, streakByDay };
}

async function measureSpecs(db: SqlDb, specs: readonly QuestSpec[], now: EpochMs): Promise<QuestBoardItem[]> {
  if (specs.length === 0) return [];
  const from = Math.min(...specs.map((spec) => spec.window.start));
  const to = Math.max(...specs.map((spec) => spec.window.end));
  const facts = await loadFacts(db, from, to, now, new Set(specs.map((spec) => spec.metric)));
  const claimed = await existingXpSources(db, specs.map((spec) => spec.key));
  return specs.map(({ target, ...spec }) => ({
    ...spec,
    progress: questProgress({
      measured: measureQuest(spec.metric, facts, spec.window, QUEST_MEASURE),
      target,
      claimed: claimed.has(spec.key),
      window: spec.window,
      now,
    }),
  }));
}

/** This week's quests and the admin's running or upcoming quests, measured on local data. */
export async function loadQuestBoard(db: SqlDb, clock: Clock): Promise<QuestBoard> {
  const now = clock.now();
  const { week, specs } = await currentSpecs(db, now);
  const items = await measureSpecs(db, specs, now);
  return {
    weekStart: week,
    weekEndsAt: weekWindow(week).window.end,
    weekly: items.filter((item) => item.kind === 'weekly'),
    events: items.filter((item) => item.kind === 'event'),
  };
}

export interface AwardedQuest {
  key: string;
  xp: number;
}

/**
 * Pays, once each, every quest the measured activity has just completed. The user never ticks an
 * XP quest: the system checks the data and rewards it (`QuestBoardRuntime` calls this after each
 * write). Idempotent: a paid quest has its `source_key` and is never paid again.
 */
export async function awardCompletedQuests(db: SqlDb, clock: Clock, newId: IdGenerator): Promise<AwardedQuest[]> {
  const now = clock.now();
  const awarded = await db.transaction(async (tx) => {
    const items = await measureSpecs(tx, (await currentSpecs(tx, now)).specs, now);
    const paid: AwardedQuest[] = [];
    for (const item of items) {
      if (item.progress.status !== 'ready') continue;
      const inserted = await insertXpOnce(
        tx,
        { id: newId(), sourceKey: item.key, sessionId: null, amount: item.xp, ruleVersion: PRODUCT.xp.ruleVersion },
        now,
      );
      if (inserted) paid.push({ key: item.key, xp: item.xp });
    }
    return paid;
  });
  if (awarded.length > 0) dataEvents.emit('xp');
  return awarded;
}

export type RefreshOutcome = 'fresh' | 'updated' | 'offline';

/**
 * Reloads the admin's limited-time quests at most every `eventRefreshMin` (unless `force`).
 * Offline, the last copy stays in use.
 */
export async function refreshEventQuests(
  db: SqlDb,
  clock: Clock,
  options: { force?: boolean; fetchLive?: () => Promise<unknown> } = {},
): Promise<RefreshOutcome> {
  const now = clock.now();
  const cache = await appStateRepo.get<EventQuestCache>(db, APP_STATE_KEYS.eventQuests);
  if (!options.force && cache && now - cache.fetchedAt < PRODUCT.questBoard.eventRefreshMin * 60_000) return 'fresh';
  let payload: unknown;
  try {
    payload = await (options.fetchLive ?? fetchLiveEventQuests)();
  } catch {
    return 'offline';
  }
  const next: EventQuestCache = { fetchedAt: now, quests: parseEventQuests(payload, EVENT_QUEST_LIMITS) };
  await appStateRepo.set(db, APP_STATE_KEYS.eventQuests, next, now);
  dataEvents.emit('questBoard');
  return 'updated';
}
