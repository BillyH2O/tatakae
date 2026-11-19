import { isQuestMetric, QUEST_METRICS, type QuestMetric } from './questBoard';
import { addDays, asLocalDate, daysBetween } from './time/localDate';
import type { LocalDate } from './types';

/**
 * Campaigns: dated challenges the admin programs for every player ("Winter Arc", 66 days). Every
 * quest of a campaign is daily: a `check` is ticked by the player on the day itself, a `metric` is
 * measured on what the app records that day (same measures as the XP quests).
 * Keep the rules in sync with `server/api/src/campaigns.ts`.
 */
export type CampaignQuest =
  | { id: string; title: string; icon: string; kind: 'check' }
  | { id: string; title: string; icon: string; kind: 'metric'; metric: QuestMetric; target: number };

export interface Campaign {
  id: string;
  title: string;
  description: string;
  /** `lib:NN` (bundled art), an https address, or '' for none. */
  image: string;
  color: string;
  /** First day, read in the device's own time zone. */
  startDay: LocalDate;
  days: number;
  dayXp: number;
  finishXp: number;
  quests: CampaignQuest[];
}

export interface CampaignLimits {
  maxTitleLength: number;
  maxDescriptionLength: number;
  maxImageLength: number;
  maxDays: number;
  maxDayXp: number;
  maxFinishXp: number;
  maxQuests: number;
  maxQuestTitleLength: number;
  maxTarget: number;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;

const QUEST_ID_RE = /^[a-z0-9-]{1,32}$/;
const ICON_RE = /^[a-z0-9-]{1,40}$/;
const COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const LIBRARY_IMAGE_RE = /^lib:\d{2}$/;
const HTTPS_IMAGE_RE = /^https:\/\/[^\s"'<>]+$/;

export function isCampaignImage(value: string, limits: Pick<CampaignLimits, 'maxImageLength'>): boolean {
  return (
    value === '' ||
    LIBRARY_IMAGE_RE.test(value) ||
    (value.length <= limits.maxImageLength && HTTPS_IMAGE_RE.test(value))
  );
}

function toDay(value: unknown): LocalDate | null {
  if (typeof value !== 'string') return null;
  try {
    return asLocalDate(value);
  } catch {
    return null;
  }
}

function parseQuest(value: unknown, limits: CampaignLimits): CampaignQuest | null {
  if (!isRecord(value)) return null;
  const { id, title, icon, kind } = value;
  if (typeof id !== 'string' || !QUEST_ID_RE.test(id)) return null;
  if (typeof title !== 'string' || title.trim() === '' || title.trim().length > limits.maxQuestTitleLength) return null;
  if (typeof icon !== 'string' || !ICON_RE.test(icon)) return null;
  if (kind === 'check') return { id, title: title.trim(), icon, kind };
  if (kind !== 'metric' || !isQuestMetric(value.metric) || !isInt(value.target, 1, limits.maxTarget)) return null;
  return { id, title: title.trim(), icon, kind, metric: value.metric, target: value.target };
}

/** One campaign of a server payload or a stored copy; null when anything is off (newer server, bad copy). */
export function parseCampaign(value: unknown, limits: CampaignLimits): Campaign | null {
  if (!isRecord(value)) return null;
  const { id, title, description, image, color, days, dayXp, finishXp, quests } = value;
  if (typeof id !== 'string' || id.length === 0 || id.length > 64) return null;
  if (typeof title !== 'string' || title.trim() === '' || title.trim().length > limits.maxTitleLength) return null;
  if (typeof description !== 'string' || description.length > limits.maxDescriptionLength) return null;
  if (typeof image !== 'string' || !isCampaignImage(image, limits)) return null;
  if (typeof color !== 'string' || !COLOR_RE.test(color)) return null;
  const startDay = toDay(value.startDay);
  if (!startDay) return null;
  if (!isInt(days, 1, limits.maxDays) || !isInt(dayXp, 0, limits.maxDayXp) || !isInt(finishXp, 0, limits.maxFinishXp)) {
    return null;
  }
  if (!Array.isArray(quests) || quests.length === 0 || quests.length > limits.maxQuests) return null;
  const parsed: CampaignQuest[] = [];
  for (const item of quests) {
    const quest = parseQuest(item, limits);
    // A quest with an unknown measure (newer server) is skipped, not the whole campaign.
    if (!quest) continue;
    if (parsed.some((other) => other.id === quest.id)) return null;
    parsed.push(quest);
  }
  if (parsed.length === 0) return null;
  return { id, title: title.trim(), description: description.trim(), image, color, startDay, days, dayXp, finishXp, quests: parsed };
}

/** The well-formed campaigns of `{ campaigns: [...] }`, soonest start first. */
export function parseCampaigns(payload: unknown, limits: CampaignLimits): Campaign[] {
  const list = isRecord(payload) && Array.isArray(payload.campaigns) ? payload.campaigns : [];
  const campaigns: Campaign[] = [];
  for (const item of list) {
    const campaign = parseCampaign(item, limits);
    if (campaign && !campaigns.some((other) => other.id === campaign.id)) campaigns.push(campaign);
  }
  return campaigns.sort((a, b) => (a.startDay < b.startDay ? -1 : a.startDay > b.startDay ? 1 : a.id.localeCompare(b.id)));
}

// --- Calendar ----------------------------------------------------------------------------------

export type CampaignPhase = 'upcoming' | 'running' | 'ended';

export const campaignEndDay = (campaign: Pick<Campaign, 'startDay' | 'days'>): LocalDate =>
  addDays(campaign.startDay, campaign.days - 1);

export function campaignPhase(campaign: Pick<Campaign, 'startDay' | 'days'>, today: LocalDate): CampaignPhase {
  if (today < campaign.startDay) return 'upcoming';
  return today > campaignEndDay(campaign) ? 'ended' : 'running';
}

/** 1-based number of `today` in the campaign, kept within `[1, days]`. */
export function campaignDayNumber(campaign: Pick<Campaign, 'startDay' | 'days'>, today: LocalDate): number {
  if (today <= campaign.startDay) return 1;
  return Math.min(campaign.days, daysBetween(campaign.startDay, today) + 1);
}

export function campaignDays(campaign: Pick<Campaign, 'startDay' | 'days'>): LocalDate[] {
  return Array.from({ length: campaign.days }, (_, index) => addDays(campaign.startDay, index));
}

/** The first day that counts for a player: the start, or the day they joined if later. */
export function firstCountedDay(campaign: Pick<Campaign, 'startDay'>, joinedOn: LocalDate): LocalDate {
  return joinedOn > campaign.startDay ? joinedOn : campaign.startDay;
}

/** Counted days up to `today` (included), in order. */
export function countedDaysSoFar(
  campaign: Pick<Campaign, 'startDay' | 'days'>,
  joinedOn: LocalDate,
  today: LocalDate,
): LocalDate[] {
  const first = firstCountedDay(campaign, joinedOn);
  const end = campaignEndDay(campaign);
  const last = today < end ? today : end;
  const days: LocalDate[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}

// --- One day ------------------------------------------------------------------------------------

export interface CampaignQuestState {
  quest: CampaignQuest;
  done: boolean;
  /** Metric quests: measured value that day, capped at the target. */
  value: number | null;
}

export interface CampaignDayResult {
  day: LocalDate;
  quests: CampaignQuestState[];
  done: number;
  total: number;
  complete: boolean;
}

/**
 * `checked`: ids of the check quests ticked that day. `measured`: value of each metric quest that day.
 */
export function campaignDayResult(
  day: LocalDate,
  quests: readonly CampaignQuest[],
  checked: ReadonlySet<string>,
  measured: ReadonlyMap<string, number>,
): CampaignDayResult {
  const states = quests.map((quest): CampaignQuestState => {
    if (quest.kind === 'check') return { quest, done: checked.has(quest.id), value: null };
    const value = Math.min(Math.max(0, Math.floor(measured.get(quest.id) ?? 0)), quest.target);
    return { quest, done: value >= quest.target, value };
  });
  const done = states.filter((state) => state.done).length;
  return { day, quests: states, done, total: states.length, complete: states.length > 0 && done === states.length };
}

// --- Whole campaign -----------------------------------------------------------------------------

/** One square of the campaign grid. */
export type CampaignCellState = 'notJoined' | 'complete' | 'partial' | 'missed' | 'today' | 'future';

export function campaignCells(
  campaign: Pick<Campaign, 'startDay' | 'days'>,
  joinedOn: LocalDate | null,
  today: LocalDate,
  results: ReadonlyMap<LocalDate, CampaignDayResult>,
): { day: LocalDate; state: CampaignCellState }[] {
  const first = joinedOn ? firstCountedDay(campaign, joinedOn) : null;
  return campaignDays(campaign).map((day) => {
    if (day > today) return { day, state: 'future' };
    if (!first || day < first) return { day, state: day === today ? 'today' : 'notJoined' };
    const result = results.get(day);
    if (result?.complete) return { day, state: 'complete' };
    if (day === today) return { day, state: 'today' };
    return { day, state: result && result.done > 0 ? 'partial' : 'missed' };
  });
}

export interface CampaignSummary {
  /** Days that count and are over (today too once it is complete). */
  settled: number;
  complete: number;
  /** `complete / settled`, 0 before any settled day. */
  rate: number;
  bestStreak: number;
  currentStreak: number;
  perQuest: { questId: string; done: number }[];
  /** Ended with a rate at or above the threshold. */
  success: boolean;
}

/**
 * `results`: the counted days so far, in order (today last while the campaign runs). Today is only
 * settled once complete: the day is not lost before midnight.
 */
export function campaignSummary(
  results: readonly CampaignDayResult[],
  quests: readonly CampaignQuest[],
  today: LocalDate,
  phase: CampaignPhase,
  successRate: number,
): CampaignSummary {
  const settledDays = results.filter((result) => result.day < today || result.complete);
  const complete = settledDays.filter((result) => result.complete).length;
  let best = 0;
  let run = 0;
  for (const result of settledDays) {
    run = result.complete ? run + 1 : 0;
    best = Math.max(best, run);
  }
  let current = 0;
  for (let index = settledDays.length - 1; index >= 0 && settledDays[index]?.complete; index -= 1) current += 1;
  const rate = settledDays.length === 0 ? 0 : complete / settledDays.length;
  return {
    settled: settledDays.length,
    complete,
    rate,
    bestStreak: best,
    currentStreak: current,
    perQuest: quests.map((quest) => ({
      questId: quest.id,
      done: settledDays.filter((result) => result.quests.some((state) => state.quest.id === quest.id && state.done)).length,
    })),
    success: phase === 'ended' && settledDays.length > 0 && rate >= successRate,
  };
}

/** XP idempotency keys (`xp_transactions.source_key`). */
export const campaignSourceKey = {
  day: (campaignId: string, day: LocalDate) => `campaign:${campaignId}:${day}`,
  finish: (campaignId: string) => `campaign:${campaignId}:finish`,
};

// --- Admin draft --------------------------------------------------------------------------------

export type CampaignDraft = Omit<Campaign, 'id'>;

export type CampaignDraftError =
  | 'titleEmpty'
  | 'titleTooLong'
  | 'descriptionTooLong'
  | 'image'
  | 'days'
  | 'dayXp'
  | 'finishXp'
  | 'noQuest'
  | 'tooManyQuests'
  | 'questTitle'
  | 'questTarget';

/** Same rules as the server, checked before sending so the admin form can say what is wrong. */
export function checkCampaignDraft(draft: CampaignDraft, limits: CampaignLimits): CampaignDraftError | null {
  const title = draft.title.trim();
  if (title === '') return 'titleEmpty';
  if (title.length > limits.maxTitleLength) return 'titleTooLong';
  if (draft.description.trim().length > limits.maxDescriptionLength) return 'descriptionTooLong';
  if (!isCampaignImage(draft.image.trim(), limits)) return 'image';
  if (!isInt(draft.days, 1, limits.maxDays)) return 'days';
  if (!isInt(draft.dayXp, 0, limits.maxDayXp)) return 'dayXp';
  if (!isInt(draft.finishXp, 0, limits.maxFinishXp)) return 'finishXp';
  if (draft.quests.length === 0) return 'noQuest';
  if (draft.quests.length > limits.maxQuests) return 'tooManyQuests';
  for (const quest of draft.quests) {
    const questTitle = quest.title.trim();
    if (questTitle === '' || questTitle.length > limits.maxQuestTitleLength) return 'questTitle';
    if (quest.kind === 'metric' && !isInt(quest.target, 1, limits.maxTarget)) return 'questTarget';
  }
  return null;
}

/** Measures a campaign quest can use (all of the XP quests'). */
export const CAMPAIGN_METRICS: readonly QuestMetric[] = QUEST_METRICS;
