import type { BlockEntry } from './blocker/stats';
import { JOURNAL_PARTS, journalDraftProgress } from './journal';
import { addDays, startOfLocalDay, toLocalDate, weekStart } from './time/localDate';
import type { EpochMs, HabitOccurrence, JournalDay, LocalDate } from './types';

/**
 * What a quest can measure. Only activity the app records itself counts — the timer, the native
 * blocker, same-day check-ins and entries — never a value the user types in afterwards.
 * Keep in sync with `server/api/src/eventQuests.ts` (the admin creates event quests on these).
 */
export const QUEST_METRICS = [
  'focus_sessions',
  'focus_minutes',
  'blocker_sessions',
  'blocker_minutes',
  'habit_checks',
  'streak_days',
  'journal_days',
  'why_reads',
] as const;
export type QuestMetric = (typeof QUEST_METRICS)[number];

export function isQuestMetric(value: unknown): value is QuestMetric {
  return typeof value === 'string' && (QUEST_METRICS as readonly string[]).includes(value);
}

/** Half-open instant range `[start, end)`. */
export interface QuestWindow {
  start: EpochMs;
  end: EpochMs;
}

/** A finished timer session that was never corrected (corrections are declarations, not measures). */
export interface TimerSessionFact {
  startedAt: EpochMs;
  focusedSec: number;
}

/** Everything a quest is measured on, loaded for a range that covers every quest window. */
export interface ActivityFacts {
  timerSessions: readonly TimerSessionFact[];
  blockEntries: readonly BlockEntry[];
  /** Done habit occurrences (`completedAt` set). */
  habitChecks: readonly Pick<HabitOccurrence, 'localDate' | 'completedAt'>[];
  journalDays: readonly JournalDay[];
  /** Last local day "My why" was opened. */
  whyReadOn: LocalDate | null;
  /** Longest current habit streak at the end of each local day (only the days that were computed). */
  streakByDay: ReadonlyMap<LocalDate, number>;
}

export interface MeasureOptions {
  /** A timer session counts as "a session" from this much focus. */
  minSessionSec: number;
}

const within = (at: EpochMs, window: QuestWindow) => at >= window.start && at < window.end;

/** Local days touched by the window, in order. */
export function windowDays(window: QuestWindow): LocalDate[] {
  if (window.end <= window.start) return [];
  const last = toLocalDate(window.end - 1);
  const days: LocalDate[] = [];
  for (let day = toLocalDate(window.start); day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}

/** Seconds of an enforced block that fall inside the window (a Pomodoro is scaled to its focus). */
function blockSecondsWithin(entry: BlockEntry, window: QuestWindow): number {
  const wallMs = entry.endedAt - entry.startedAt;
  if (wallMs <= 0) return 0;
  const overlapMs = Math.min(entry.endedAt, window.end) - Math.max(entry.startedAt, window.start);
  if (overlapMs <= 0) return 0;
  const counted = entry.durationSec === null ? wallMs / 1000 : Math.min(wallMs / 1000, Math.max(0, entry.durationSec));
  return (counted * overlapMs) / wallMs;
}

/** Progress of `metric` inside `window`. */
export function measureQuest(
  metric: QuestMetric,
  facts: ActivityFacts,
  window: QuestWindow,
  options: MeasureOptions,
): number {
  switch (metric) {
    case 'focus_sessions':
      return facts.timerSessions.filter((s) => within(s.startedAt, window) && s.focusedSec >= options.minSessionSec)
        .length;
    case 'focus_minutes':
      return facts.timerSessions
        .filter((s) => within(s.startedAt, window))
        .reduce((sum, s) => sum + Math.floor(Math.max(0, s.focusedSec) / 60), 0);
    case 'blocker_sessions':
      return facts.blockEntries.filter((e) => e.outcome === 'completed' && within(e.startedAt, window)).length;
    case 'blocker_minutes': {
      const sec = facts.blockEntries
        .filter((e) => e.outcome !== 'active')
        .reduce((sum, e) => sum + blockSecondsWithin(e, window), 0);
      return Math.floor(sec / 60);
    }
    case 'habit_checks':
      // Checked on its own day: ticking off past days later does not count.
      return facts.habitChecks.filter(
        (o) => o.completedAt !== null && within(o.completedAt, window) && toLocalDate(o.completedAt) === o.localDate,
      ).length;
    case 'streak_days': {
      let best = 0;
      for (const day of windowDays(window)) best = Math.max(best, facts.streakByDay.get(day) ?? 0);
      return best;
    }
    case 'journal_days':
      // A complete entry started on its own day: back-filled days do not count.
      return facts.journalDays.filter(
        (d) =>
          within(d.createdAt, window) &&
          toLocalDate(d.createdAt) === d.localDate &&
          journalDraftProgress(d) >= JOURNAL_PARTS,
      ).length;
    case 'why_reads':
      return facts.whyReadOn !== null && windowDays(window).includes(facts.whyReadOn) ? 1 : 0;
  }
}

// --- Quests -----------------------------------------------------------------------------------

export interface WeeklyQuestDefinition {
  id: string;
  metric: QuestMetric;
  target: number;
  xp: number;
}

/** A limited-time quest programmed by the admin (`GET /quests/live`). */
export interface EventQuest {
  id: string;
  title: string;
  description: string;
  metric: QuestMetric;
  target: number;
  xp: number;
  startsAt: EpochMs;
  endsAt: EpochMs;
}

export type QuestStatus = 'upcoming' | 'in_progress' | 'ready' | 'claimed' | 'expired';

export interface QuestProgress {
  /** Measured value, capped at the target. */
  value: number;
  target: number;
  status: QuestStatus;
}

export function questProgress(input: {
  measured: number;
  target: number;
  claimed: boolean;
  window: QuestWindow;
  now: EpochMs;
}): QuestProgress {
  const value = Math.min(Math.max(0, Math.floor(input.measured)), input.target);
  const status: QuestStatus = input.claimed
    ? 'claimed'
    : input.now < input.window.start
      ? 'upcoming'
      : input.now >= input.window.end
        ? 'expired'
        : value >= input.target
          ? 'ready'
          : 'in_progress';
  return { value, target: input.target, status };
}

/** The local week (Monday → Sunday) holding `today`, as an instant window. */
export function weekWindow(today: LocalDate): { weekStart: LocalDate; window: QuestWindow } {
  const start = weekStart(today);
  return { weekStart: start, window: { start: startOfLocalDay(start), end: startOfLocalDay(addDays(start, 7)) } };
}

export function eventWindow(quest: Pick<EventQuest, 'startsAt' | 'endsAt'>): QuestWindow {
  return { start: quest.startsAt, end: quest.endsAt };
}

/** XP idempotency keys (`xp_transactions.source_key`): one reward per quest, per week, per day. */
export const questSourceKey = {
  weekly: (week: LocalDate, questId: string) => `weekly:${week}:${questId}`,
  event: (questId: string) => `event:${questId}`,
  journalDay: (day: LocalDate) => `journal:${day}`,
};

// --- Event quests from the server -------------------------------------------------------------

export interface EventQuestLimits {
  maxXp: number;
  maxTarget: number;
  maxTitleLength: number;
  maxDescriptionLength: number;
  maxDays: number;
}

const DAY_MS = 86_400_000;
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Keeps the well-formed quests of a server payload; unknown metrics (newer server) are skipped. */
export function parseEventQuests(payload: unknown, limits: EventQuestLimits): EventQuest[] {
  const list = isRecord(payload) && Array.isArray(payload.quests) ? payload.quests : [];
  const quests: EventQuest[] = [];
  for (const item of list) {
    if (!isRecord(item)) continue;
    const { id, title, description, metric, target, xp, startsAt, endsAt } = item;
    if (typeof id !== 'string' || id.length === 0 || id.length > 64) continue;
    if (typeof title !== 'string' || title.trim() === '' || title.length > limits.maxTitleLength) continue;
    if (typeof description !== 'string' || description.length > limits.maxDescriptionLength) continue;
    if (!isQuestMetric(metric)) continue;
    if (!isInt(target, 1, limits.maxTarget) || !isInt(xp, 1, limits.maxXp)) continue;
    if (!isInt(startsAt, 1, Number.MAX_SAFE_INTEGER) || !isInt(endsAt, 1, Number.MAX_SAFE_INTEGER)) continue;
    if (endsAt <= startsAt || endsAt - startsAt > limits.maxDays * DAY_MS) continue;
    quests.push({ id, title: title.trim(), description: description.trim(), metric, target, xp, startsAt, endsAt });
  }
  return quests.sort((a, b) => a.endsAt - b.endsAt);
}

export interface EventQuestDraft {
  title: string;
  description: string;
  metric: QuestMetric;
  target: number;
  xp: number;
  startsAt: EpochMs;
  endsAt: EpochMs;
}

export type EventQuestDraftError =
  | 'titleEmpty'
  | 'titleTooLong'
  | 'descriptionTooLong'
  | 'target'
  | 'xp'
  | 'window'
  | 'tooLong';

/** Same rules as the server, checked before sending so the admin form can say what is wrong. */
export function checkEventQuestDraft(draft: EventQuestDraft, limits: EventQuestLimits): EventQuestDraftError | null {
  const title = draft.title.trim();
  if (title === '') return 'titleEmpty';
  if (title.length > limits.maxTitleLength) return 'titleTooLong';
  if (draft.description.trim().length > limits.maxDescriptionLength) return 'descriptionTooLong';
  if (!isInt(draft.target, 1, limits.maxTarget)) return 'target';
  if (!isInt(draft.xp, 1, limits.maxXp)) return 'xp';
  if (!(draft.endsAt > draft.startsAt)) return 'window';
  if (draft.endsAt - draft.startsAt > limits.maxDays * DAY_MS) return 'tooLong';
  return null;
}
