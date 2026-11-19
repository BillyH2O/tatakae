import { PRODUCT } from '../config/product';
import type { TimerSessionFact } from './questBoard';
import { createRng, randInt } from './random';
import { addDays, daysBetween, firstDayOfMonth, lastDayOfMonth, parseLocalDate, toLocalDate, weekStart } from './time/localDate';
import type { LocalDate } from './types';
import { levelFromXp } from './xp';

/**
 * World leaderboard. Only what the app measures itself is ranked: timer focus (never typed in or
 * corrected), active days built on it, and screen time where Android measures it. Habits, tasks and
 * the journal are ticked by hand, so they never count. The server (`server/api/src/leaderboard.ts`)
 * computes the official score; the copy here only serves demo mode and the breakdown.
 */

export const LEADERBOARD_PERIODS = ['week', 'month', 'all'] as const;
export type LeaderboardPeriod = (typeof LEADERBOARD_PERIODS)[number];

export const LEADERBOARD_METRICS = ['power', 'focus', 'consistency', 'discipline'] as const;
export type LeaderboardMetric = (typeof LEADERBOARD_METRICS)[number];

export const isLeaderboardPeriod = (value: unknown): value is LeaderboardPeriod =>
  typeof value === 'string' && (LEADERBOARD_PERIODS as readonly string[]).includes(value);

export const isLeaderboardMetric = (value: unknown): value is LeaderboardMetric =>
  typeof value === 'string' && (LEADERBOARD_METRICS as readonly string[]).includes(value);

/** Server key of the period containing `today`: the Monday, `YYYY-MM`, or `all`. */
export function leaderboardPeriodKey(period: LeaderboardPeriod, today: LocalDate): string {
  switch (period) {
    case 'week':
      return weekStart(today);
    case 'month':
      return today.slice(0, 7);
    case 'all':
      return 'all';
  }
}

// --- Snapshot (what this device sends) ---------------------------------------------------------

export interface LeaderboardPeriodStats {
  period: LeaderboardPeriod;
  key: string;
  /** Timer focus of sessions started in the period. */
  focusSec: number;
  /** Days with at least `activeDayMinSec` of timer focus. */
  activeDays: number;
  /** Days from the start of the period (or the first focus day, for all time) to today. */
  spanDays: number;
  /** Average screen time per complete measured day; null where it is not measured. */
  screenAvgSec: number | null;
  screenDays: number;
}

export interface SnapshotInput {
  timerSessions: readonly TimerSessionFact[];
  /** Measured screen seconds per day (Android), or null when this device does not measure it. */
  screenByDay: ReadonlyMap<LocalDate, number> | null;
  /** First day with measured screen time. */
  screenFirstDay: LocalDate | null;
  today: LocalDate;
}

export interface SnapshotOptions {
  activeDayMinSec: number;
}

/** Timer focus per local day, counted on the day the session started (like the quests). */
export function focusSecByDay(sessions: readonly TimerSessionFact[]): Map<LocalDate, number> {
  const byDay = new Map<LocalDate, number>();
  for (const session of sessions) {
    const day = toLocalDate(session.startedAt);
    byDay.set(day, (byDay.get(day) ?? 0) + Math.max(0, Math.floor(session.focusedSec)));
  }
  return byDay;
}

function periodStart(period: LeaderboardPeriod, today: LocalDate, firstFocusDay: LocalDate | null): LocalDate {
  if (period === 'week') return weekStart(today);
  if (period === 'month') return firstDayOfMonth(today);
  return firstFocusDay !== null && firstFocusDay < today ? firstFocusDay : today;
}

function screenAverage(
  input: SnapshotInput,
  from: LocalDate,
  period: LeaderboardPeriod,
): { screenAvgSec: number | null; screenDays: number } {
  const { screenByDay, screenFirstDay, today } = input;
  if (screenByDay === null || screenFirstDay === null) return { screenAvgSec: null, screenDays: 0 };
  // Complete days only: today is still running and would flatter the average.
  const start = period === 'all' || screenFirstDay > from ? screenFirstDay : from;
  const end = addDays(today, -1);
  if (end < start) return { screenAvgSec: null, screenDays: 0 };
  let total = 0;
  let days = 0;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    total += screenByDay.get(day) ?? 0;
    days += 1;
  }
  return { screenAvgSec: Math.round(total / days), screenDays: days };
}

/** The three periods this device reports for its player. */
export function buildLeaderboardSnapshot(input: SnapshotInput, options: SnapshotOptions): LeaderboardPeriodStats[] {
  const byDay = focusSecByDay(input.timerSessions);
  const focusDays = [...byDay.keys()].filter((day) => day <= input.today).sort();
  const firstFocusDay = focusDays[0] ?? null;
  return LEADERBOARD_PERIODS.map((period) => {
    const from = periodStart(period, input.today, firstFocusDay);
    let focusSec = 0;
    let activeDays = 0;
    for (const day of focusDays) {
      if (day < from) continue;
      const sec = byDay.get(day) ?? 0;
      focusSec += sec;
      if (sec >= options.activeDayMinSec) activeDays += 1;
    }
    return {
      period,
      key: leaderboardPeriodKey(period, input.today),
      focusSec,
      activeDays,
      spanDays: daysBetween(from, input.today) + 1,
      ...screenAverage(input, from, period),
    };
  });
}

// --- Score (same rule as the server) -----------------------------------------------------------

export type LeaderboardScoreConfig = (typeof PRODUCT)['leaderboard']['score'];

export interface PowerParts {
  /** 0..1 each; `screen` is null where screen time is not measured (the neutral value is used). */
  focus: number;
  consistency: number;
  screen: number | null;
}

/** Days the score is spread over: 7, the days of the month, or the span with a floor for all time. */
export function leaderboardPeriodDays(
  period: LeaderboardPeriod,
  key: string,
  spanDays: number,
  config: Pick<LeaderboardScoreConfig, 'allTimeMinDays'> = PRODUCT.leaderboard.score,
): number {
  if (period === 'week') return 7;
  if (period === 'month') return parseLocalDate(lastDayOfMonth(`${key}-01` as LocalDate)).d;
  return Math.max(spanDays, config.allTimeMinDays);
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function powerParts(
  stats: Pick<LeaderboardPeriodStats, 'focusSec' | 'activeDays' | 'screenAvgSec' | 'screenDays'>,
  periodDays: number,
  config: LeaderboardScoreConfig = PRODUCT.leaderboard.score,
): PowerParts {
  const days = Math.max(1, periodDays);
  const measured = stats.screenAvgSec !== null && stats.screenDays >= config.screenMinDays;
  return {
    focus: clamp01(stats.focusSec / (days * config.focusTargetSecPerDay)),
    consistency: clamp01(stats.activeDays / days),
    screen:
      measured && stats.screenAvgSec !== null
        ? clamp01((config.screenZeroSec - stats.screenAvgSec) / (config.screenZeroSec - config.screenFullSec))
        : null,
  };
}

export function powerScore(parts: PowerParts, config: LeaderboardScoreConfig = PRODUCT.leaderboard.score): number {
  const { weights } = config;
  return Math.round(
    1000 *
      (weights.focus * parts.focus +
        weights.consistency * parts.consistency +
        weights.screen * (parts.screen ?? config.screenNeutral)),
  );
}

// --- Boards (what the server sends back) -------------------------------------------------------

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  pseudo: string;
  level: number;
  totalXp: number;
  /** Relative server path, absolute URL, `demo:<n>` in demo mode, or null (the app logo is shown). */
  avatarUrl: string | null;
  power: number;
  parts: PowerParts;
  focusSec: number;
  activeDays: number;
  periodDays: number;
  screenAvgSec: number | null;
  /** Set when moderation hid this player's name or photo (the board shows neutral ones). */
  moderated?: true;
}

export interface LeaderboardBoard {
  period: LeaderboardPeriod;
  key: string;
  metric: LeaderboardMetric;
  /** Ranked players in this board (more than `entries` when the list is cut). */
  total: number;
  entries: LeaderboardEntry[];
}

export interface MyLeaderboardRank {
  me: LeaderboardEntry | null;
  total: number;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isRatio = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;

export function parseLeaderboardEntry(value: unknown, maxPseudoLength = PRODUCT.profile.maxNameLength): LeaderboardEntry | null {
  if (!isRecord(value) || !isRecord(value.parts)) return null;
  const { rank, playerId, pseudo, level, totalXp, avatarUrl, power, parts, focusSec, activeDays, periodDays, screenAvgSec } =
    value as Record<string, unknown> & { parts: Record<string, unknown> };
  if (!isCount(rank) || rank < 1) return null;
  if (typeof playerId !== 'string' || playerId.length === 0 || playerId.length > 64) return null;
  if (typeof pseudo !== 'string') return null;
  const name = pseudo.trim();
  if (name.length === 0 || [...name].length > maxPseudoLength) return null;
  if (!isCount(level) || level < 1 || !isCount(totalXp)) return null;
  if (avatarUrl !== null && (typeof avatarUrl !== 'string' || avatarUrl.length > 512)) return null;
  if (!isCount(power) || power > 1000) return null;
  if (!isRatio(parts.focus) || !isRatio(parts.consistency) || !(parts.screen === null || isRatio(parts.screen))) return null;
  if (!isCount(focusSec) || !isCount(activeDays) || !isCount(periodDays) || periodDays < 1) return null;
  if (!(screenAvgSec === null || isCount(screenAvgSec))) return null;
  return {
    rank,
    playerId,
    pseudo: name,
    level,
    totalXp,
    avatarUrl,
    power,
    parts: { focus: parts.focus, consistency: parts.consistency, screen: parts.screen },
    focusSec,
    activeDays,
    periodDays,
    screenAvgSec,
    ...(value.moderated === true ? { moderated: true as const } : {}),
  };
}

/** `{ board }` from `GET /leaderboard`; null when the answer is not for the board asked for. */
export function parseLeaderboardBoard(
  payload: unknown,
  expected: { period: LeaderboardPeriod; key: string; metric: LeaderboardMetric },
  limit = PRODUCT.leaderboard.pageSize,
): LeaderboardBoard | null {
  const board = isRecord(payload) ? payload.board : null;
  if (!isRecord(board) || !Array.isArray(board.entries)) return null;
  if (board.period !== expected.period || board.key !== expected.key || board.metric !== expected.metric) return null;
  const entries: LeaderboardEntry[] = [];
  for (const item of board.entries) {
    const entry = parseLeaderboardEntry(item);
    if (entry && !entries.some((other) => other.playerId === entry.playerId)) entries.push(entry);
    if (entries.length >= limit) break;
  }
  entries.sort((a, b) => a.rank - b.rank);
  const total = isCount(board.total) ? Math.max(board.total, entries.length) : entries.length;
  return { ...expected, total, entries };
}

/** `{ me, total }` from `GET /me/leaderboard`. */
export function parseMyRank(payload: unknown): MyLeaderboardRank | null {
  if (!isRecord(payload)) return null;
  const me = payload.me === null ? null : parseLeaderboardEntry(payload.me);
  if (payload.me !== null && me === null) return null;
  return { me, total: isCount(payload.total) ? payload.total : 0 };
}

// --- Ranking (demo mode; the server ranks the real board the same way) ------------------------

/** The value a board is sorted on (for discipline: average screen time, lower is better). */
export function metricValue(entry: Pick<LeaderboardEntry, 'power' | 'focusSec' | 'activeDays' | 'screenAvgSec'>, metric: LeaderboardMetric): number | null {
  switch (metric) {
    case 'power':
      return entry.power;
    case 'focus':
      return entry.focusSec;
    case 'consistency':
      return entry.activeDays;
    case 'discipline':
      return entry.screenAvgSec;
  }
}

/** Discipline only ranks players whose screen time is measured and who focused at least one day. */
export function isRankedOn(entry: Pick<LeaderboardEntry, 'activeDays' | 'parts'>, metric: LeaderboardMetric): boolean {
  return metric !== 'discipline' || (entry.parts.screen !== null && entry.activeDays >= 1);
}

function compareOn(a: LeaderboardEntry, b: LeaderboardEntry, metric: LeaderboardMetric): number {
  switch (metric) {
    case 'power':
      return b.power - a.power || b.focusSec - a.focusSec;
    case 'focus':
      return b.focusSec - a.focusSec;
    case 'consistency':
      return b.activeDays - a.activeDays || b.focusSec - a.focusSec;
    case 'discipline':
      return (a.screenAvgSec ?? Infinity) - (b.screenAvgSec ?? Infinity) || b.focusSec - a.focusSec;
  }
}

/** Sorts and numbers the players like SQL `rank()`: ties share a rank, the next one skips. */
export function rankEntries(entries: readonly LeaderboardEntry[], metric: LeaderboardMetric): LeaderboardEntry[] {
  const sorted = entries.filter((entry) => isRankedOn(entry, metric)).sort((a, b) => compareOn(a, b, metric) || a.playerId.localeCompare(b.playerId));
  let rank = 0;
  return sorted.map((entry, index) => {
    const previous = sorted[index - 1];
    if (!previous || compareOn(previous, entry, metric) !== 0) rank = index + 1;
    return { ...entry, rank };
  });
}

/** A player row from this device's own snapshot (demo "me"). */
export function entryFromStats(
  stats: LeaderboardPeriodStats,
  player: { playerId: string; pseudo: string; totalXp: number; avatarUrl: string | null },
  config: LeaderboardScoreConfig = PRODUCT.leaderboard.score,
): LeaderboardEntry {
  const periodDays = leaderboardPeriodDays(stats.period, stats.key, stats.spanDays, config);
  const parts = powerParts(stats, periodDays, config);
  return {
    rank: 1,
    ...player,
    level: levelFromXp(player.totalXp).level,
    power: powerScore(parts, config),
    parts,
    focusSec: stats.focusSec,
    activeDays: stats.activeDays,
    periodDays,
    screenAvgSec: parts.screen === null ? null : stats.screenAvgSec,
  };
}

// --- Demo players ------------------------------------------------------------------------------

/** Original handles for the demo board (no real people, no franchise names). */
const DEMO_PSEUDOS = [
  'Kaze no Ren', 'Mirae', 'Asterion', 'Yuzu', 'Nightquill', 'Solenne', 'Ravik', 'Hoshiko', 'Taro.dev', 'Ilse',
  'Moro', 'Kitsune77', 'Aoi', 'Brann', 'Selka', 'Orin', 'Tsubaki', 'Vale', 'Juno', 'Rook', 'Emberline',
  'Saya', 'Fen', 'Kairo', 'Lumi', 'Dax', 'Nami-chan', 'Odile', 'Pax', 'Quill', 'Rei', 'Sora', 'Tamsin',
  'Ume', 'Wren', 'Zephyr', 'Akio', 'Bryn', 'Cielo', 'Doran',
];

/** Number of `demo:<n>` avatar images the UI knows (`ui/leaderboard/avatarSource.ts`). */
export const DEMO_AVATAR_COUNT = 8;

/** A deterministic field of fictional players for one period (demo database only). */
export function demoLeaderboardPlayers(
  period: LeaderboardPeriod,
  today: LocalDate,
  count: number,
  config: LeaderboardScoreConfig = PRODUCT.leaderboard.score,
): LeaderboardEntry[] {
  const key = leaderboardPeriodKey(period, today);
  const spanDays =
    period === 'all' ? 0 : daysBetween(period === 'week' ? weekStart(today) : firstDayOfMonth(today), today) + 1;
  const players: LeaderboardEntry[] = [];
  for (let index = 0; index < Math.min(count, DEMO_PSEUDOS.length); index += 1) {
    const rng = createRng(9001 + index * 7919);
    const drive = 0.25 + 0.75 * rng() ** 0.6; // a few very regular players, a long tail
    const historyDays = randInt(rng, 20, 400);
    const span = period === 'all' ? historyDays : spanDays;
    const activeDays = Math.min(span, Math.round(span * drive * (0.55 + 0.45 * rng())));
    const focusSec = Math.round(activeDays * (25 * 60 + rng() * drive * 3 * 3600));
    const measured = rng() < 0.6;
    const screenAvgSec = measured ? Math.round((1 + rng() * 6) * 3600 * (1.2 - drive * 0.6)) : null;
    const totalXp = Math.round(historyDays * drive * (40 + rng() * 80));
    players.push(
      entryFromStats(
        { period, key, focusSec, activeDays, spanDays: span, screenAvgSec, screenDays: measured ? Math.min(span, 30) : 0 },
        {
          playerId: `demo-${index}`,
          pseudo: DEMO_PSEUDOS[index] ?? `Player ${index + 1}`,
          totalXp,
          avatarUrl: rng() < 0.7 ? `demo:${index % DEMO_AVATAR_COUNT}` : null,
        },
        config,
      ),
    );
  }
  return players;
}
