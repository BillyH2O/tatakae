// Dated challenges the admin programs for every player (server/db/migrations/003_event_campaigns.sql).
// The server only stores and serves them: enrollment, checks, measures and XP stay on each device.

import { QUEST_METRICS, type QuestMetric } from './eventQuests';
import type { Parsed, Queryable } from './sync';

/** Same bounds as `PRODUCT.campaigns` in the app and the SQL CHECKs. */
export const CAMPAIGN_LIMITS = {
  maxTitle: 60,
  maxDescription: 400,
  maxImage: 500,
  maxDays: 120,
  maxDayXp: 200,
  maxFinishXp: 2000,
  maxQuests: 8,
  maxQuestTitle: 60,
  maxTarget: 10_000,
} as const;
const MAX_LIVE = 20;
const MAX_ADMIN_LIST = 200;

export type CampaignQuestInput =
  | { id: string; title: string; icon: string; kind: 'check' }
  | { id: string; title: string; icon: string; kind: 'metric'; metric: QuestMetric; target: number };

export interface CampaignInput {
  title: string;
  description: string;
  /** `lib:NN` (an image bundled with the app), an https address, or '' for none. */
  image: string;
  color: string;
  /** `YYYY-MM-DD`, read as a local day on each device. */
  startDay: string;
  days: number;
  dayXp: number;
  finishXp: number;
  quests: CampaignQuestInput[];
}

export interface Campaign extends CampaignInput {
  id: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const text = (v: unknown): string | null => (typeof v === 'string' ? v.trim() : null);

const QUEST_ID_RE = /^[a-z0-9-]{1,32}$/;
const ICON_RE = /^[a-z0-9-]{1,40}$/;
const COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const LIBRARY_IMAGE_RE = /^lib:\d{2}$/;
const HTTPS_IMAGE_RE = /^https:\/\/[^\s"'<>]+$/;

/** A real calendar day written `YYYY-MM-DD`. */
export function isDayString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function isCampaignImage(value: string): boolean {
  return value === '' || LIBRARY_IMAGE_RE.test(value) || (value.length <= CAMPAIGN_LIMITS.maxImage && HTTPS_IMAGE_RE.test(value));
}

function parseQuest(value: unknown): CampaignQuestInput | null {
  if (!isRecord(value)) return null;
  const id = value.id;
  const title = text(value.title);
  const icon = value.icon;
  if (typeof id !== 'string' || !QUEST_ID_RE.test(id)) return null;
  if (!title || title.length > CAMPAIGN_LIMITS.maxQuestTitle) return null;
  if (typeof icon !== 'string' || !ICON_RE.test(icon)) return null;
  if (value.kind === 'check') return { id, title, icon, kind: 'check' };
  if (value.kind !== 'metric') return null;
  const metric = value.metric;
  if (typeof metric !== 'string' || !(QUEST_METRICS as readonly string[]).includes(metric)) return null;
  if (!isInt(value.target, 1, CAMPAIGN_LIMITS.maxTarget)) return null;
  return { id, title, icon, kind: 'metric', metric: metric as QuestMetric, target: value.target };
}

export function parseCampaignInput(body: unknown): Parsed<CampaignInput> {
  if (!isRecord(body)) return { ok: false, error: 'body must be an object' };
  const title = text(body.title) ?? '';
  if (title.length === 0 || title.length > CAMPAIGN_LIMITS.maxTitle) return { ok: false, error: 'title invalid' };
  const description = body.description === undefined ? '' : text(body.description);
  if (description === null || description.length > CAMPAIGN_LIMITS.maxDescription) {
    return { ok: false, error: 'description invalid' };
  }
  const image = body.image === undefined ? '' : text(body.image);
  if (image === null || !isCampaignImage(image)) return { ok: false, error: 'image invalid' };
  const color = body.color;
  if (typeof color !== 'string' || !COLOR_RE.test(color)) return { ok: false, error: 'color invalid' };
  if (!isDayString(body.startDay)) return { ok: false, error: 'start day invalid' };
  if (!isInt(body.days, 1, CAMPAIGN_LIMITS.maxDays)) return { ok: false, error: 'days invalid' };
  if (!isInt(body.dayXp, 0, CAMPAIGN_LIMITS.maxDayXp)) return { ok: false, error: 'day xp invalid' };
  if (!isInt(body.finishXp, 0, CAMPAIGN_LIMITS.maxFinishXp)) return { ok: false, error: 'finish xp invalid' };
  if (!Array.isArray(body.quests) || body.quests.length === 0 || body.quests.length > CAMPAIGN_LIMITS.maxQuests) {
    return { ok: false, error: 'quests invalid' };
  }
  const quests: CampaignQuestInput[] = [];
  for (const item of body.quests) {
    const quest = parseQuest(item);
    if (!quest) return { ok: false, error: 'quest invalid' };
    if (quests.some((other) => other.id === quest.id)) return { ok: false, error: 'quest id repeated' };
    quests.push(quest);
  }
  return {
    ok: true,
    value: {
      title,
      description,
      image,
      color: color.toUpperCase(),
      startDay: body.startDay,
      days: body.days,
      dayXp: body.dayXp,
      finishXp: body.finishXp,
      quests,
    },
  };
}

type CampaignRow = {
  id: string;
  title: string;
  description: string;
  image: string;
  color: string;
  start_day: string;
  days: number;
  day_xp: number;
  finish_xp: number;
  quests: CampaignQuestInput[];
};

// `to_char`: node-pg would turn a `date` into a JS Date at the server's own midnight.
const COLUMNS = `id, title, description, image, color, to_char(start_day, 'YYYY-MM-DD') AS start_day,
  days, day_xp, finish_xp, quests`;

const toCampaign = (row: CampaignRow): Campaign => ({
  id: row.id,
  title: row.title,
  description: row.description,
  image: row.image,
  color: row.color,
  startDay: row.start_day,
  days: row.days,
  dayXp: row.day_xp,
  finishXp: row.finish_xp,
  quests: row.quests,
});

const values = (input: CampaignInput) => [
  input.title,
  input.description,
  input.image,
  input.color,
  input.startDay,
  input.days,
  input.dayXp,
  input.finishXp,
  JSON.stringify(input.quests),
];

/** `YYYY-MM-DD` one day before `now` in UTC: a day of slack for players ahead of or behind UTC. */
export function liveCutoffDay(now: number): string {
  return new Date(now - 86_400_000).toISOString().slice(0, 10);
}

/** Campaigns not ended yet (running or upcoming), soonest start first. */
export async function listLiveCampaigns(db: Queryable, now: number): Promise<Campaign[]> {
  const { rows } = await db.query<CampaignRow>(
    `SELECT ${COLUMNS} FROM event_campaigns
      WHERE start_day + days > $1::date
      ORDER BY start_day, id LIMIT ${MAX_LIVE}`,
    [liveCutoffDay(now)],
  );
  return rows.map(toCampaign);
}

export async function listAllCampaigns(db: Queryable): Promise<Campaign[]> {
  const { rows } = await db.query<CampaignRow>(
    `SELECT ${COLUMNS} FROM event_campaigns ORDER BY start_day DESC, id LIMIT ${MAX_ADMIN_LIST}`,
  );
  return rows.map(toCampaign);
}

export async function insertCampaign(db: Queryable, id: string, input: CampaignInput, adminId: string): Promise<Campaign> {
  const { rows } = await db.query<CampaignRow>(
    `INSERT INTO event_campaigns
       (id, title, description, image, color, start_day, days, day_xp, finish_xp, quests, created_by)
     VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8, $9, $10::jsonb, $11)
     RETURNING ${COLUMNS}`,
    [id, ...values(input), adminId],
  );
  return toCampaign(rows[0]!);
}

/** Null when no campaign has this id. */
export async function updateCampaign(db: Queryable, id: string, input: CampaignInput): Promise<Campaign | null> {
  const { rows } = await db.query<CampaignRow>(
    `UPDATE event_campaigns
        SET title = $2, description = $3, image = $4, color = $5, start_day = $6::date, days = $7,
            day_xp = $8, finish_xp = $9, quests = $10::jsonb, updated_at = now()
      WHERE id = $1
      RETURNING ${COLUMNS}`,
    [id, ...values(input)],
  );
  return rows[0] ? toCampaign(rows[0]) : null;
}

/** False when no campaign has this id. */
export async function deleteCampaign(db: Queryable, id: string): Promise<boolean> {
  const { rows } = await db.query('DELETE FROM event_campaigns WHERE id = $1 RETURNING id', [id]);
  return rows.length > 0;
}
