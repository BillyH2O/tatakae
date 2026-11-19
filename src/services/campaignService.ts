import { APP_STATE_KEYS } from '../config/appStateKeys';
import { PRODUCT } from '../config/product';
import {
  appStateRepo,
  campaignXpEarned,
  type CampaignEnrollmentRow,
  deleteCampaignEnrollment,
  getCampaignEnrollment,
  insertCampaignEnrollment,
  insertXpOnce,
  listCampaignChecks,
  listCampaignEnrollments,
  toggleCampaignCheckRow,
  updateCampaignDefinition,
} from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import {
  type Campaign,
  campaignCells,
  type CampaignCellState,
  campaignDayNumber,
  type CampaignDayResult,
  campaignDayResult,
  type CampaignLimits,
  type CampaignPhase,
  campaignPhase,
  campaignSourceKey,
  type CampaignSummary,
  campaignSummary,
  countedDaysSoFar,
  parseCampaign,
  parseCampaigns,
} from '../domain/campaigns';
import { measureQuest, type QuestMetric } from '../domain/questBoard';
import { startOfLocalDay, startOfNextLocalDay, toLocalDate } from '../domain/time/localDate';
import type { EpochMs, LocalDate } from '../domain/types';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';
import type { IdGenerator } from './ids';
import { fetchLiveCampaigns } from './questBoard/eventQuestApi';
import { loadFacts, QUEST_MEASURE } from './questBoardService';
import { createHabitQuest } from './questService';

export const CAMPAIGN_LIMITS: CampaignLimits = {
  maxTitleLength: PRODUCT.campaigns.maxTitleLength,
  maxDescriptionLength: PRODUCT.campaigns.maxDescriptionLength,
  maxImageLength: PRODUCT.campaigns.maxImageLength,
  maxDays: PRODUCT.campaigns.maxDays,
  maxDayXp: PRODUCT.campaigns.maxDayXp,
  maxFinishXp: PRODUCT.campaigns.maxFinishXp,
  maxQuests: PRODUCT.campaigns.maxQuests,
  maxQuestTitleLength: PRODUCT.campaigns.maxQuestTitleLength,
  maxTarget: PRODUCT.campaigns.maxTarget,
};

export interface CampaignCache {
  fetchedAt: EpochMs;
  campaigns: Campaign[];
}

/** Quest ids already turned into habits, per campaign (the recap's "Keep as habit"). */
type KeptQuests = Record<string, string[]>;

export interface CampaignView {
  campaign: Campaign;
  phase: CampaignPhase;
  /** 1-based day of the campaign today, within `[1, days]`. */
  dayNumber: number;
  /** Null when the player has not joined. */
  joinedOn: LocalDate | null;
  /** Today's quests: joined and running only. */
  today: CampaignDayResult | null;
  cells: { day: LocalDate; state: CampaignCellState }[];
  /** Joined only. */
  summary: CampaignSummary | null;
  xpEarned: number;
  keptQuestIds: string[];
}

export interface CampaignBoard {
  /** Joined, running or upcoming. */
  joined: CampaignView[];
  /** Not joined, running or upcoming. */
  open: CampaignView[];
  /** Joined and over: their recap. */
  finished: CampaignView[];
  /** A joined campaign still has quests to do today (the dot on the Event tab). */
  todayPending: boolean;
}

const parseDefinition = (row: CampaignEnrollmentRow): Campaign | null => {
  try {
    return parseCampaign(JSON.parse(row.definition), CAMPAIGN_LIMITS);
  } catch {
    return null;
  }
};

async function cachedCampaigns(db: SqlDb): Promise<Campaign[]> {
  const cache = await appStateRepo.get<CampaignCache>(db, APP_STATE_KEYS.campaigns);
  // Parsed again: the limits may have changed since the copy was stored.
  return cache ? parseCampaigns({ campaigns: cache.campaigns }, CAMPAIGN_LIMITS) : [];
}

/** Each counted day so far, measured: ticks for check quests, local data for metric quests. */
async function dayResults(
  db: SqlDb,
  campaign: Campaign,
  joinedOn: LocalDate,
  today: LocalDate,
  now: EpochMs,
): Promise<CampaignDayResult[]> {
  const days = countedDaysSoFar(campaign, joinedOn, today);
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return [];

  const checks = await listCampaignChecks(db, campaign.id);
  const checkedByDay = new Map<LocalDate, Set<string>>();
  for (const check of checks) {
    const set = checkedByDay.get(check.localDate) ?? new Set<string>();
    set.add(check.questId);
    checkedByDay.set(check.localDate, set);
  }

  const metrics = new Set<QuestMetric>();
  for (const quest of campaign.quests) if (quest.kind === 'metric') metrics.add(quest.metric);
  const facts = metrics.size > 0 ? await loadFacts(db, startOfLocalDay(first), startOfNextLocalDay(last), now, metrics) : null;

  return days.map((day) => {
    const measured = new Map<string, number>();
    if (facts) {
      const window = { start: startOfLocalDay(day), end: startOfNextLocalDay(day) };
      for (const quest of campaign.quests) {
        if (quest.kind === 'metric') measured.set(quest.id, measureQuest(quest.metric, facts, window, QUEST_MEASURE));
      }
    }
    return campaignDayResult(day, campaign.quests, checkedByDay.get(day) ?? new Set(), measured);
  });
}

async function buildView(
  db: SqlDb,
  campaign: Campaign,
  joinedOn: LocalDate | null,
  today: LocalDate,
  now: EpochMs,
  kept: KeptQuests,
): Promise<CampaignView> {
  const phase = campaignPhase(campaign, today);
  const results = joinedOn ? await dayResults(db, campaign, joinedOn, today, now) : [];
  const byDay = new Map(results.map((result) => [result.day, result]));
  return {
    campaign,
    phase,
    dayNumber: campaignDayNumber(campaign, today),
    joinedOn,
    today: joinedOn && phase === 'running' ? (byDay.get(today) ?? null) : null,
    cells: campaignCells(campaign, joinedOn, today, byDay),
    summary: joinedOn ? campaignSummary(results, campaign.quests, today, phase, PRODUCT.campaigns.successRate) : null,
    xpEarned: joinedOn ? await campaignXpEarned(db, campaign.id) : 0,
    keptQuestIds: kept[campaign.id] ?? [],
  };
}

/** Joined campaigns (their stored copy, or the fresher live one) and the live ones not joined. */
async function knownCampaigns(db: SqlDb): Promise<{ campaign: Campaign; joinedOn: LocalDate | null }[]> {
  const [live, enrollments] = await Promise.all([cachedCampaigns(db), listCampaignEnrollments(db)]);
  const liveById = new Map(live.map((campaign) => [campaign.id, campaign]));
  const list: { campaign: Campaign; joinedOn: LocalDate | null }[] = [];
  for (const row of enrollments) {
    const campaign = liveById.get(row.campaignId) ?? parseDefinition(row);
    if (campaign) list.push({ campaign, joinedOn: row.joinedOn });
  }
  for (const campaign of live) {
    if (!enrollments.some((row) => row.campaignId === campaign.id)) list.push({ campaign, joinedOn: null });
  }
  return list;
}

export async function loadCampaignBoard(db: SqlDb, clock: Clock): Promise<CampaignBoard> {
  const now = clock.now();
  const today = toLocalDate(now);
  const kept = (await appStateRepo.get<KeptQuests>(db, APP_STATE_KEYS.campaignKeptQuests)) ?? {};
  const views: CampaignView[] = [];
  for (const { campaign, joinedOn } of await knownCampaigns(db)) {
    views.push(await buildView(db, campaign, joinedOn, today, now, kept));
  }
  const joined = views.filter((view) => view.joinedOn && view.phase !== 'ended');
  return {
    joined,
    // An ended campaign nobody joined is of no use here.
    open: views.filter((view) => !view.joinedOn && view.phase !== 'ended'),
    finished: views.filter((view) => view.joinedOn && view.phase === 'ended').reverse(),
    todayPending: joined.some((view) => view.today !== null && !view.today.complete),
  };
}

/** One campaign, joined or live; null when it is neither (left, or gone from the server). */
export async function loadCampaignView(db: SqlDb, clock: Clock, campaignId: string): Promise<CampaignView | null> {
  const now = clock.now();
  const found = (await knownCampaigns(db)).find((item) => item.campaign.id === campaignId);
  if (!found) return null;
  const kept = (await appStateRepo.get<KeptQuests>(db, APP_STATE_KEYS.campaignKeptQuests)) ?? {};
  return buildView(db, found.campaign, found.joinedOn, toLocalDate(now), now, kept);
}

/** Joins a live campaign that has not ended. Joining twice keeps the first day. */
export async function joinCampaign(db: SqlDb, clock: Clock, campaignId: string): Promise<boolean> {
  const now = clock.now();
  const today = toLocalDate(now);
  const campaign = (await cachedCampaigns(db)).find((item) => item.id === campaignId);
  if (!campaign || campaignPhase(campaign, today) === 'ended') return false;
  await insertCampaignEnrollment(db, { campaignId, joinedOn: today, definition: JSON.stringify(campaign) }, now);
  dataEvents.emit('campaigns');
  return true;
}

/** Leaves a campaign: enrollment and ticks are deleted; XP already earned stays. */
export async function leaveCampaign(db: SqlDb, clock: Clock, campaignId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await deleteCampaignEnrollment(tx, campaignId);
    const kept = (await appStateRepo.get<KeptQuests>(tx, APP_STATE_KEYS.campaignKeptQuests)) ?? {};
    if (kept[campaignId]) {
      delete kept[campaignId];
      await appStateRepo.set(tx, APP_STATE_KEYS.campaignKeptQuests, kept, clock.now());
    }
  });
  dataEvents.emit('campaigns');
}

/**
 * Ticks or unticks a check quest, for today only and while the campaign runs: past days are read-only.
 * Returns whether the quest is now ticked, or null when it cannot be ticked.
 */
export async function toggleCampaignQuest(
  db: SqlDb,
  clock: Clock,
  campaignId: string,
  questId: string,
): Promise<boolean | null> {
  const now = clock.now();
  const today = toLocalDate(now);
  const ticked = await db.transaction(async (tx) => {
    const row = await getCampaignEnrollment(tx, campaignId);
    const campaign = row ? parseDefinition(row) : null;
    if (!row || !campaign || campaignPhase(campaign, today) !== 'running') return null;
    const quest = campaign.quests.find((item) => item.id === questId);
    if (!quest || quest.kind !== 'check') return null;
    return toggleCampaignCheckRow(tx, { campaignId, questId, localDate: today }, now);
  });
  if (ticked !== null) dataEvents.emit('campaigns');
  return ticked;
}

export interface AwardedCampaignXp {
  key: string;
  xp: number;
}

/**
 * Pays, once each, the day XP of every complete counted day and the finish bonus of a campaign that
 * ended above the success rate. Called with the XP quests after each write (`QuestBoardRuntime`).
 */
export async function awardCampaigns(db: SqlDb, clock: Clock, newId: IdGenerator): Promise<AwardedCampaignXp[]> {
  const now = clock.now();
  const today = toLocalDate(now);
  const paid = await db.transaction(async (tx) => {
    const list: AwardedCampaignXp[] = [];
    const pay = async (key: string, xp: number) => {
      if (xp <= 0) return;
      const inserted = await insertXpOnce(
        tx,
        { id: newId(), sourceKey: key, sessionId: null, amount: xp, ruleVersion: PRODUCT.xp.ruleVersion },
        now,
      );
      if (inserted) list.push({ key, xp });
    };
    for (const row of await listCampaignEnrollments(tx)) {
      const campaign = parseDefinition(row);
      if (!campaign) continue;
      const results = await dayResults(tx, campaign, row.joinedOn, today, now);
      for (const result of results) {
        if (result.complete) await pay(campaignSourceKey.day(campaign.id, result.day), campaign.dayXp);
      }
      const phase = campaignPhase(campaign, today);
      const summary = campaignSummary(results, campaign.quests, today, phase, PRODUCT.campaigns.successRate);
      if (summary.success) await pay(campaignSourceKey.finish(campaign.id), campaign.finishXp);
    }
    return list;
  });
  if (paid.length > 0) dataEvents.emit('xp', 'campaigns');
  return paid;
}

/** Recap: turns one check quest of a campaign into a personal habit, every day of the week. */
export async function keepCampaignQuestAsHabit(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  campaignId: string,
  questId: string,
): Promise<boolean> {
  const view = await loadCampaignView(db, clock, campaignId);
  const quest = view?.campaign.quests.find((item) => item.id === questId);
  if (!view || !quest || view.keptQuestIds.includes(questId)) return false;
  await createHabitQuest(
    db,
    clock,
    {
      id: newId(),
      title: quest.title,
      icon: quest.icon,
      color: view.campaign.color,
      categoryId: null,
      weekdaysMask: 0b1111111,
      reminderTime: null,
    },
    newId,
  );
  const kept = (await appStateRepo.get<KeptQuests>(db, APP_STATE_KEYS.campaignKeptQuests)) ?? {};
  kept[campaignId] = [...(kept[campaignId] ?? []), questId];
  await appStateRepo.set(db, APP_STATE_KEYS.campaignKeptQuests, kept, clock.now());
  dataEvents.emit('campaigns');
  return true;
}

export type CampaignRefreshOutcome = 'fresh' | 'updated' | 'offline';

/**
 * Reloads the admin's campaigns at most every `refreshMin` (unless `force`) and refreshes the stored
 * copy of each joined one still online. Offline, the last copy stays in use.
 */
export async function refreshCampaigns(
  db: SqlDb,
  clock: Clock,
  options: { force?: boolean; fetchLive?: () => Promise<unknown> } = {},
): Promise<CampaignRefreshOutcome> {
  const now = clock.now();
  const cache = await appStateRepo.get<CampaignCache>(db, APP_STATE_KEYS.campaigns);
  if (!options.force && cache && now - cache.fetchedAt < PRODUCT.campaigns.refreshMin * 60_000) return 'fresh';
  let payload: unknown;
  try {
    payload = await (options.fetchLive ?? fetchLiveCampaigns)();
  } catch {
    return 'offline';
  }
  const campaigns = parseCampaigns(payload, CAMPAIGN_LIMITS);
  await db.transaction(async (tx) => {
    await appStateRepo.set(tx, APP_STATE_KEYS.campaigns, { fetchedAt: now, campaigns } satisfies CampaignCache, now);
    for (const campaign of campaigns) {
      await updateCampaignDefinition(tx, campaign.id, JSON.stringify(campaign), now);
    }
  });
  dataEvents.emit('campaigns');
  return 'updated';
}
