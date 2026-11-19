// World leaderboard (server/db/migrations/004_leaderboard.sql). Each joined device sends its own
// measured snapshot; the server bounds it, computes the level and the Power score, and ranks.
// Same rules as `src/domain/leaderboard.ts` and `PRODUCT.leaderboard` in the app.

import { randomUUID } from 'node:crypto';

import { maskedPseudo, pseudoProblem } from './moderation';
import type { Parsed, Queryable } from './sync';

// HYPOTHÈSE PRODUIT — modifiable : focus chronométré qui donne la note pleine, par jour.
export const FOCUS_TARGET_SEC_PER_DAY = 7200;
// HYPOTHÈSE PRODUIT — modifiable : au-delà, un instantané est refusé (16 h de focus par jour).
export const MAX_FOCUS_SEC_PER_DAY = 57_600;
// HYPOTHÈSE PRODUIT — modifiable : temps d'écran moyen par jour pour la note pleine (1 h 30) et nulle (6 h).
export const SCREEN_FULL_SEC = 5400;
export const SCREEN_ZERO_SEC = 21_600;
// HYPOTHÈSE PRODUIT — modifiable : part écran quand il n'est pas mesuré (iOS, web, accès refusé).
export const SCREEN_NEUTRAL = 0.5;
// HYPOTHÈSE PRODUIT — modifiable : jours complets mesurés avant que le temps d'écran compte.
export const SCREEN_MIN_DAYS = 2;
// HYPOTHÈSE PRODUIT — modifiable : plancher de jours du classement global (un nouveau joueur ne bat pas un ancien).
export const ALL_TIME_MIN_DAYS = 30;
// HYPOTHÈSE PRODUIT — modifiable : poids de la note Power.
export const WEIGHTS = { focus: 0.5, consistency: 0.3, screen: 0.2 } as const;
// Keep in sync with `PRODUCT.xp.levelStepXp` in src/config/product.ts.
export const LEVEL_STEP_XP = 60;
export const MAX_TOTAL_XP = 10_000_000;
export const MAX_SPAN_DAYS = 3650;
export const AVATAR_MAX_BYTES = 32_768;
export const BOARD_LIMIT = 100;
export const MIN_PUSH_INTERVAL_MS = 20_000;
const MAX_PSEUDO = 24;

export const PERIODS = ['week', 'month', 'all'] as const;
export type Period = (typeof PERIODS)[number];
export const METRICS = ['power', 'focus', 'consistency', 'discipline'] as const;
export type Metric = (typeof METRICS)[number];

export interface BoardQuery {
  period: Period;
  key: string;
  metric: Metric;
}

export interface SnapshotStat {
  period: Period;
  key: string;
  focusSec: number;
  activeDays: number;
  spanDays: number;
  screenAvgSec: number | null;
  screenDays: number;
}

export interface SnapshotInput {
  pseudo: string;
  totalXp: number;
  stats: SnapshotStat[];
  /** Absent: keep the stored photo. Null: remove it. */
  avatar?: { version: string; jpeg: Buffer } | null;
}

export interface PowerParts {
  focus: number;
  consistency: number;
  screen: number | null;
}

export interface Entry {
  rank: number;
  playerId: string;
  pseudo: string;
  level: number;
  totalXp: number;
  avatarUrl: string | null;
  power: number;
  parts: PowerParts;
  focusSec: number;
  activeDays: number;
  periodDays: number;
  screenAvgSec: number | null;
  /** True when moderation hid this player's name or photo (the board shows a neutral one). */
  moderated: boolean;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const isPeriod = (v: unknown): v is Period => typeof v === 'string' && (PERIODS as readonly string[]).includes(v);
const isMetric = (v: unknown): v is Metric => typeof v === 'string' && (METRICS as readonly string[]).includes(v);

// --- Pure rules --------------------------------------------------------------------------------

function daysInMonth(key: string): number {
  const [y, m] = key.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** A key of `period`: a real Monday, a real month, or `all`. */
export function isPeriodKey(period: Period, key: unknown): key is string {
  if (typeof key !== 'string') return false;
  if (period === 'all') return key === 'all';
  if (period === 'month') {
    const match = /^(\d{4})-(\d{2})$/.exec(key);
    return match !== null && Number(match[2]) >= 1 && Number(match[2]) <= 12;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d && date.getUTCDay() === 1;
}

/** Days the score is spread over: 7, the days of the month, or the span with a floor for all time. */
export function periodDaysFor(period: Period, key: string, spanDays: number): number {
  if (period === 'week') return 7;
  if (period === 'month') return daysInMonth(key);
  return Math.max(spanDays, ALL_TIME_MIN_DAYS);
}

/** Calendar days a period can hold (bounds of a snapshot). */
function capacityDays(period: Period, key: string, spanDays: number): number {
  if (period === 'week') return 7;
  if (period === 'month') return daysInMonth(key);
  return spanDays;
}

export const screenMeasured = (avg: number | null, days: number): avg is number => avg !== null && days >= SCREEN_MIN_DAYS;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function powerParts(stat: {
  focusSec: number;
  activeDays: number;
  periodDays: number;
  screenAvgSec: number | null;
  screenDays: number;
}): PowerParts {
  const days = Math.max(1, stat.periodDays);
  return {
    focus: clamp01(stat.focusSec / (days * FOCUS_TARGET_SEC_PER_DAY)),
    consistency: clamp01(stat.activeDays / days),
    screen: screenMeasured(stat.screenAvgSec, stat.screenDays)
      ? clamp01((SCREEN_ZERO_SEC - stat.screenAvgSec) / (SCREEN_ZERO_SEC - SCREEN_FULL_SEC))
      : null,
  };
}

export function powerScore(parts: PowerParts): number {
  return Math.round(
    1000 * (WEIGHTS.focus * parts.focus + WEIGHTS.consistency * parts.consistency + WEIGHTS.screen * (parts.screen ?? SCREEN_NEUTRAL)),
  );
}

/** Highest level whose threshold `60 × (n − 1) × n / 2` the XP reaches. */
export function levelFromXp(totalXp: number): number {
  let level = 1;
  while ((LEVEL_STEP_XP * level * (level + 1)) / 2 <= totalXp) level += 1;
  return level;
}

// --- Parsers -----------------------------------------------------------------------------------

export function parseBoardQuery(period: unknown, key: unknown, metric: unknown): Parsed<BoardQuery> {
  if (!isPeriod(period)) return { ok: false, error: 'invalid period' };
  if (!isPeriodKey(period, key)) return { ok: false, error: 'invalid key' };
  if (!isMetric(metric)) return { ok: false, error: 'invalid metric' };
  return { ok: true, value: { period, key, metric } };
}

const PLAYER_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parsePlayerId(raw: unknown): Parsed<string> {
  return typeof raw === 'string' && PLAYER_ID_RE.test(raw) ? { ok: true, value: raw.toLowerCase() } : { ok: false, error: 'invalid player' };
}

// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u001f\u007f]/;
const VERSION_RE = /^[a-z0-9]{1,64}$/;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function parseStat(value: unknown): Parsed<SnapshotStat> {
  if (!isRecord(value) || !isPeriod(value.period)) return { ok: false, error: 'invalid stat' };
  const { period, key, focusSec, activeDays, spanDays, screenAvgSec, screenDays } = value;
  if (!isPeriodKey(period, key)) return { ok: false, error: 'invalid key' };
  if (!isInt(spanDays, 1, MAX_SPAN_DAYS)) return { ok: false, error: 'invalid spanDays' };
  const days = capacityDays(period, key, spanDays);
  if (!isInt(activeDays, 0, days)) return { ok: false, error: 'invalid activeDays' };
  if (!isInt(focusSec, 0, days * MAX_FOCUS_SEC_PER_DAY)) return { ok: false, error: 'invalid focusSec' };
  if (!(screenAvgSec === null || isInt(screenAvgSec, 0, 86_400))) return { ok: false, error: 'invalid screenAvgSec' };
  if (!isInt(screenDays, 0, days)) return { ok: false, error: 'invalid screenDays' };
  return { ok: true, value: { period, key, focusSec, activeDays, spanDays, screenAvgSec, screenDays } };
}

function parseAvatar(value: unknown): Parsed<{ version: string; jpeg: Buffer } | null | undefined> {
  if (value === undefined) return { ok: true, value: undefined };
  if (value === null) return { ok: true, value: null };
  if (!isRecord(value) || typeof value.version !== 'string' || !VERSION_RE.test(value.version)) {
    return { ok: false, error: 'invalid avatar' };
  }
  const base64 = value.jpegBase64;
  if (typeof base64 !== 'string' || base64.length === 0 || base64.length > Math.ceil(AVATAR_MAX_BYTES / 3) * 4 || !BASE64_RE.test(base64)) {
    return { ok: false, error: 'invalid avatar' };
  }
  const jpeg = Buffer.from(base64, 'base64');
  if (jpeg.length < 3 || jpeg.length > AVATAR_MAX_BYTES || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) {
    return { ok: false, error: 'invalid avatar' };
  }
  return { ok: true, value: { version: value.version, jpeg } };
}

export function parseSnapshotBody(body: unknown): Parsed<SnapshotInput> {
  if (!isRecord(body)) return { ok: false, error: 'invalid body' };
  const pseudo = typeof body.pseudo === 'string' ? body.pseudo.trim() : '';
  if ([...pseudo].length < 1 || [...pseudo].length > MAX_PSEUDO || CONTROL_RE.test(pseudo)) {
    return { ok: false, error: 'invalid pseudo' };
  }
  // Offensive or impersonating names never reach the public board.
  if (pseudoProblem(pseudo) !== null) return { ok: false, error: 'pseudo_rejected' };
  if (!isInt(body.totalXp, 0, MAX_TOTAL_XP)) return { ok: false, error: 'invalid totalXp' };
  if (!Array.isArray(body.stats) || body.stats.length < 1 || body.stats.length > PERIODS.length) {
    return { ok: false, error: 'invalid stats' };
  }
  const stats: SnapshotStat[] = [];
  for (const item of body.stats) {
    const stat = parseStat(item);
    if (!stat.ok) return stat;
    if (stats.some((other) => other.period === stat.value.period)) return { ok: false, error: 'duplicate period' };
    stats.push(stat.value);
  }
  const avatar = parseAvatar(body.avatar);
  if (!avatar.ok) return avatar;
  const value: SnapshotInput = { pseudo, totalXp: body.totalXp, stats };
  if (avatar.value !== undefined) value.avatar = avatar.value;
  return { ok: true, value };
}

// --- Storage -----------------------------------------------------------------------------------

export async function lastUpdateMs(db: Queryable, userId: string): Promise<number | null> {
  const { rows } = await db.query<{ updated_ms: string | number }>(
    'SELECT (extract(epoch FROM updated_at) * 1000)::bigint AS updated_ms FROM leaderboard_players WHERE user_id = $1',
    [userId],
  );
  return rows[0] ? Number(rows[0].updated_ms) : null;
}

/** Creates or updates the player, then each period row with its computed Power. */
export async function upsertSnapshot(db: Queryable, userId: string, input: SnapshotInput): Promise<{ playerId: string }> {
  const level = levelFromXp(input.totalXp);
  const avatarMode = input.avatar === undefined ? 'keep' : input.avatar === null ? 'remove' : 'set';
  const { rows } = await db.query<{ player_id: string }>(
    `INSERT INTO leaderboard_players (user_id, player_id, pseudo, total_xp, level, avatar_version, avatar_jpeg)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id) DO UPDATE SET
       pseudo = excluded.pseudo,
       total_xp = excluded.total_xp,
       level = excluded.level,
       avatar_version = CASE WHEN $8 = 'keep' THEN leaderboard_players.avatar_version ELSE excluded.avatar_version END,
       avatar_jpeg = CASE WHEN $8 = 'keep' THEN leaderboard_players.avatar_jpeg ELSE excluded.avatar_jpeg END,
       updated_at = now()
     RETURNING player_id`,
    [
      userId,
      randomUUID(),
      input.pseudo,
      input.totalXp,
      level,
      input.avatar ? input.avatar.version : null,
      input.avatar ? input.avatar.jpeg : null,
      avatarMode,
    ],
  );
  for (const stat of input.stats) {
    const periodDays = periodDaysFor(stat.period, stat.key, stat.spanDays);
    const power = powerScore(powerParts({ ...stat, periodDays }));
    await db.query(
      `INSERT INTO leaderboard_stats
         (user_id, period, period_key, focus_sec, active_days, period_days, screen_avg_sec, screen_days, power)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (user_id, period, period_key) DO UPDATE SET
         focus_sec = excluded.focus_sec,
         active_days = excluded.active_days,
         period_days = excluded.period_days,
         screen_avg_sec = excluded.screen_avg_sec,
         screen_days = excluded.screen_days,
         power = excluded.power,
         updated_at = now()`,
      [userId, stat.period, stat.key, stat.focusSec, stat.activeDays, periodDays, stat.screenAvgSec, stat.screenDays, power],
    );
  }
  const playerId = rows[0]?.player_id;
  if (!playerId) throw new Error('leaderboard upsert returned no player');
  return { playerId };
}

/** Fixed ORDER BY per metric: never built from input. */
const ORDER_BY: Record<Metric, string> = {
  power: 's.power DESC, s.focus_sec DESC',
  focus: 's.focus_sec DESC',
  consistency: 's.active_days DESC, s.focus_sec DESC',
  discipline: 's.screen_avg_sec ASC, s.focus_sec DESC',
};

/** Discipline only ranks measured screen time of players who focused at least one day. */
const ELIGIBLE: Record<Metric, string> = {
  power: '',
  focus: '',
  consistency: '',
  discipline: `AND s.screen_avg_sec IS NOT NULL AND s.screen_days >= ${SCREEN_MIN_DAYS} AND s.active_days >= 1`,
};

/** Ranked rows of one board (`$1` period, `$2` key). */
function rankedSql(metric: Metric): string {
  return `SELECT p.user_id, p.player_id, p.pseudo, p.level, p.total_xp, p.avatar_version, p.name_hidden, p.photo_hidden,
                 s.focus_sec, s.active_days, s.period_days, s.screen_avg_sec, s.screen_days, s.power,
                 rank() OVER (ORDER BY ${ORDER_BY[metric]})::int AS rank,
                 count(*) OVER ()::int AS total
          FROM leaderboard_stats s
          JOIN leaderboard_players p ON p.user_id = s.user_id
          WHERE s.period = $1 AND s.period_key = $2 AND p.banned_at IS NULL ${ELIGIBLE[metric]}`;
}

interface RankedRow {
  user_id: string;
  player_id: string;
  pseudo: string;
  level: number;
  total_xp: number;
  avatar_version: string | null;
  name_hidden?: boolean;
  photo_hidden?: boolean;
  focus_sec: number;
  active_days: number;
  period_days: number;
  screen_avg_sec: number | null;
  screen_days: number;
  power: number;
  rank: number;
  total: number;
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

export function toEntry(row: RankedRow): Entry {
  const parts = powerParts({
    focusSec: row.focus_sec,
    activeDays: row.active_days,
    periodDays: row.period_days,
    screenAvgSec: row.screen_avg_sec,
    screenDays: row.screen_days,
  });
  const nameHidden = row.name_hidden === true;
  const photoHidden = row.photo_hidden === true;
  return {
    rank: row.rank,
    playerId: row.player_id,
    pseudo: nameHidden ? maskedPseudo(row.player_id) : row.pseudo,
    level: row.level,
    totalXp: row.total_xp,
    avatarUrl:
      row.avatar_version && !photoHidden ? `/leaderboard/avatars/${row.player_id}?v=${row.avatar_version}` : null,
    power: row.power,
    parts: { focus: round3(parts.focus), consistency: round3(parts.consistency), screen: parts.screen === null ? null : round3(parts.screen) },
    focusSec: row.focus_sec,
    activeDays: row.active_days,
    periodDays: row.period_days,
    screenAvgSec: screenMeasured(row.screen_avg_sec, row.screen_days) ? row.screen_avg_sec : null,
    moderated: nameHidden || photoHidden,
  };
}

export async function listBoard(
  db: Queryable,
  query: BoardQuery,
  limit = BOARD_LIMIT,
): Promise<{ total: number; entries: Entry[] }> {
  const { rows } = await db.query<RankedRow>(`${rankedSql(query.metric)} ORDER BY rank, p.user_id LIMIT $3`, [
    query.period,
    query.key,
    Math.min(Math.max(1, limit), BOARD_LIMIT),
  ]);
  let total = rows[0]?.total ?? 0;
  if (rows.length === 0) total = await boardTotal(db, query);
  return { total, entries: rows.map(toEntry) };
}

async function boardTotal(db: Queryable, query: BoardQuery): Promise<number> {
  const { rows } = await db.query<{ total: number }>(
    `SELECT count(*)::int AS total FROM leaderboard_stats s JOIN leaderboard_players p ON p.user_id = s.user_id
     WHERE s.period = $1 AND s.period_key = $2 AND p.banned_at IS NULL ${ELIGIBLE[query.metric]}`,
    [query.period, query.key],
  );
  return rows[0]?.total ?? 0;
}

export async function myRank(db: Queryable, userId: string, query: BoardQuery): Promise<{ me: Entry | null; total: number }> {
  const { rows } = await db.query<RankedRow>(`SELECT * FROM (${rankedSql(query.metric)}) ranked WHERE ranked.user_id = $3`, [
    query.period,
    query.key,
    userId,
  ]);
  const row = rows[0];
  return row ? { me: toEntry(row), total: row.total } : { me: null, total: await boardTotal(db, query) };
}

export async function deletePlayer(db: Queryable, userId: string): Promise<boolean> {
  const { rows } = await db.query('DELETE FROM leaderboard_players WHERE user_id = $1 RETURNING user_id', [userId]);
  return rows.length > 0;
}

export async function getAvatar(db: Queryable, playerId: string): Promise<{ jpeg: Buffer; version: string } | null> {
  const { rows } = await db.query<{ avatar_jpeg: Buffer | null; avatar_version: string | null }>(
    'SELECT avatar_jpeg, avatar_version FROM leaderboard_players WHERE player_id = $1 AND NOT photo_hidden AND banned_at IS NULL',
    [playerId],
  );
  const row = rows[0];
  return row?.avatar_jpeg && row.avatar_version ? { jpeg: row.avatar_jpeg, version: row.avatar_version } : null;
}
