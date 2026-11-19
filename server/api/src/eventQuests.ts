// Limited-time quests the admin programs for every player (server/db/migrations/002_event_quests.sql).
// The server only stores and serves them: each device measures progress on its own data.

import type { Parsed, Queryable } from './sync';

/** Same list as `QUEST_METRICS` in the app (src/domain/questBoard.ts). */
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

/** Same bounds as `PRODUCT.questBoard` in the app and the SQL CHECKs. */
export const LIMITS = { maxTitle: 60, maxDescription: 200, maxTarget: 10_000, maxXp: 500, maxDays: 31 } as const;
const DAY_MS = 86_400_000;
const MAX_LIVE = 50;
const MAX_ADMIN_LIST = 200;
const ID_RE = /^[a-zA-Z0-9-]{8,64}$/;

export interface EventQuestInput {
  title: string;
  description: string;
  metric: QuestMetric;
  target: number;
  xp: number;
  startsAt: number;
  endsAt: number;
}

export interface EventQuest extends EventQuestInput {
  id: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;

export function parseQuestId(value: unknown): Parsed<string> {
  return typeof value === 'string' && ID_RE.test(value) ? { ok: true, value } : { ok: false, error: 'invalid id' };
}

export function parseEventQuestInput(body: unknown): Parsed<EventQuestInput> {
  if (!isRecord(body)) return { ok: false, error: 'body must be an object' };
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (title.length === 0 || title.length > LIMITS.maxTitle) return { ok: false, error: 'title invalid' };
  const description = body.description === undefined ? '' : body.description;
  if (typeof description !== 'string' || description.trim().length > LIMITS.maxDescription) {
    return { ok: false, error: 'description invalid' };
  }
  const metric = body.metric;
  if (typeof metric !== 'string' || !(QUEST_METRICS as readonly string[]).includes(metric)) {
    return { ok: false, error: 'metric invalid' };
  }
  if (!isInt(body.target, 1, LIMITS.maxTarget)) return { ok: false, error: 'target invalid' };
  if (!isInt(body.xp, 1, LIMITS.maxXp)) return { ok: false, error: 'xp invalid' };
  const { startsAt, endsAt } = body;
  if (!isInt(startsAt, 1, Number.MAX_SAFE_INTEGER) || !isInt(endsAt, 1, Number.MAX_SAFE_INTEGER) || endsAt <= startsAt) {
    return { ok: false, error: 'window invalid' };
  }
  if (endsAt - startsAt > LIMITS.maxDays * DAY_MS) return { ok: false, error: 'window too long' };
  return {
    ok: true,
    value: { title, description: description.trim(), metric: metric as QuestMetric, target: body.target, xp: body.xp, startsAt, endsAt },
  };
}

const listOf = (value: string | undefined, normalize: (item: string) => string = (item) => item) =>
  (value ?? '')
    .split(',')
    .map((item) => normalize(item.trim()))
    .filter((item) => item.length > 0);

const normalizeEmail = (email: string) => email.toLowerCase();

/**
 * Admins: the Neon Auth users whose id is in `ADMIN_USER_IDS` or whose verified email is in
 * `ADMIN_EMAILS` (both comma-separated). `verifiedEmail` is null unless the token says it is verified,
 * so nobody becomes admin by signing up with an admin's address.
 */
export function isAdmin(
  user: { id: string; verifiedEmail: string | null },
  env: { ADMIN_USER_IDS?: string; ADMIN_EMAILS?: string },
): boolean {
  if (user.id && listOf(env.ADMIN_USER_IDS).includes(user.id)) return true;
  return user.verifiedEmail !== null && listOf(env.ADMIN_EMAILS, normalizeEmail).includes(normalizeEmail(user.verifiedEmail));
}

/** The token's email when the token also says it is verified (Neon Auth / Better Auth claims). */
export function verifiedEmailOf(payload: Record<string, unknown>): string | null {
  const verified = payload.emailVerified === true || payload.email_verified === true;
  return verified && typeof payload.email === 'string' && payload.email.trim() ? payload.email.trim() : null;
}

type QuestRow = {
  id: string;
  title: string;
  description: string;
  metric: QuestMetric;
  target: number;
  xp: number;
  starts_at: string;
  ends_at: string;
};

const COLUMNS = 'id, title, description, metric, target, xp, starts_at, ends_at';

const toQuest = (row: QuestRow): EventQuest => ({
  id: row.id,
  title: row.title,
  description: row.description,
  metric: row.metric,
  target: row.target,
  xp: row.xp,
  // `bigint` comes back from pg as a string.
  startsAt: Number(row.starts_at),
  endsAt: Number(row.ends_at),
});

/** Quests not ended yet (running or upcoming), soonest end first. */
export async function listLiveQuests(db: Queryable, now: number): Promise<EventQuest[]> {
  const { rows } = await db.query<QuestRow>(
    `SELECT ${COLUMNS} FROM event_quests WHERE ends_at > $1 ORDER BY ends_at, id LIMIT ${MAX_LIVE}`,
    [now],
  );
  return rows.map(toQuest);
}

export async function listAllQuests(db: Queryable): Promise<EventQuest[]> {
  const { rows } = await db.query<QuestRow>(
    `SELECT ${COLUMNS} FROM event_quests ORDER BY starts_at DESC, id LIMIT ${MAX_ADMIN_LIST}`,
  );
  return rows.map(toQuest);
}

export async function insertQuest(db: Queryable, id: string, input: EventQuestInput, adminId: string): Promise<EventQuest> {
  const { rows } = await db.query<QuestRow>(
    `INSERT INTO event_quests (id, title, description, metric, target, xp, starts_at, ends_at, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING ${COLUMNS}`,
    [id, input.title, input.description, input.metric, input.target, input.xp, input.startsAt, input.endsAt, adminId],
  );
  return toQuest(rows[0]!);
}

/** Null when no quest has this id. */
export async function updateQuest(db: Queryable, id: string, input: EventQuestInput): Promise<EventQuest | null> {
  const { rows } = await db.query<QuestRow>(
    `UPDATE event_quests
        SET title = $2, description = $3, metric = $4, target = $5, xp = $6, starts_at = $7, ends_at = $8,
            updated_at = now()
      WHERE id = $1
      RETURNING ${COLUMNS}`,
    [id, input.title, input.description, input.metric, input.target, input.xp, input.startsAt, input.endsAt],
  );
  return rows[0] ? toQuest(rows[0]) : null;
}

/** False when no quest has this id. */
export async function deleteQuest(db: Queryable, id: string): Promise<boolean> {
  const { rows } = await db.query('DELETE FROM event_quests WHERE id = $1 RETURNING id', [id]);
  return rows.length > 0;
}
