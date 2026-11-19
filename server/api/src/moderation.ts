// Leaderboard moderation (server/db/migrations/005_leaderboard_moderation.sql), for App Store
// guideline 1.2 and the Google Play UGC policy:
// - a name filter: offensive or impersonating pseudos are refused before they are public;
// - reports from any player (with or without an account), one per reporter and player;
// - automatic hiding of the name and photo once enough distinct people report a player, pending review;
// - an admin review: hide the name or photo, ban, dismiss (show again) or restore;
// - a mail to the support address for every new report, so it is reviewed within 24 h.
import { createHash } from 'node:crypto';

import type { Parsed, Queryable } from './sync';

// HYPOTHÈSE PRODUIT — modifiable : signalements distincts (non traités) qui masquent nom et photo en attendant la revue.
export const REPORT_HIDE_THRESHOLD = 3;
// HYPOTHÈSE PRODUIT — modifiable : signalements qu'une même personne peut envoyer par 24 h.
export const REPORTS_PER_DAY = 20;
export const REPORT_NOTE_MAX = 280;
export const ADMIN_REPORTS_LIMIT = 100;

export const REPORT_REASONS = ['name', 'photo', 'cheating', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const MODERATION_ACTIONS = ['hide_name', 'hide_photo', 'ban', 'dismiss', 'restore'] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

// --- Name filter -------------------------------------------------------------------------------

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };

/**
 * Refused wherever they appear, even glued to other letters ("xXfuckXx"). Only words that are not
 * part of ordinary names. EN + FR, the app's two audiences.
 */
const BLOCKED_ANYWHERE = [
  'fuck', 'motherf', 'nigger', 'nigga', 'faggot', 'cocksuck', 'dickhead', 'asshole', 'bitch', 'whore',
  'slut', 'pussy', 'porn', 'rapist', 'pedophil', 'paedophil', 'hitler', 'killyourself', 'bullshit', 'shithead',
  'connard', 'connasse', 'salope', 'encule', 'putain', 'bougnoul', 'youpin',
  'tafiole', 'enfoire', 'ntamere', 'niquetamere', 'fdpute',
];

/** Refused as a whole word only (short words that hide inside ordinary names: "Scunthorpe"). */
const BLOCKED_WORDS = [
  'cunt', 'cock', 'dick', 'ass', 'fag', 'rape', 'tits', 'penis', 'vagina', 'sex', 'nazi', 'heil', 'kkk',
  'isis', 'pedo', 'retard', 'kys', 'cum', 'jizz', 'twat', 'wank', 'nig', 'shit',
  'pute', 'batard', 'pd', 'fdp', 'ntm', 'negre', 'tapette', 'nique', 'niquer', 'bite', 'couille', 'chienne', 'gouine', 'pede',
];

/** Names that pretend to speak for the app. */
const RESERVED_WORDS = ['admin', 'administrator', 'moderator', 'mod', 'staff', 'support', 'tatakae', 'official', 'system'];

const squeeze = (s: string) => s.replace(/(.)\1+/g, '$1');
const BLOCKED_ANYWHERE_SQUEEZED = BLOCKED_ANYWHERE.map(squeeze);
const BLOCKED_WORDS_SQUEEZED = new Set(BLOCKED_WORDS.map(squeeze));
const RESERVED = new Set(RESERVED_WORDS);

/** Lower case, no accents, leetspeak undone; only letters, digits and spaces left. */
export function normalizeName(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[0134578@$!|]/g, (ch) => LEET[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Why a pseudo is refused on the public board, or null when it may be shown. */
export function pseudoProblem(raw: string): 'offensive' | 'reserved' | null {
  const normal = normalizeName(raw);
  const glued = normal.replace(/ /g, '');
  const squeezed = squeeze(glued);
  if (BLOCKED_ANYWHERE.some((word) => glued.includes(word)) || BLOCKED_ANYWHERE_SQUEEZED.some((word) => squeezed.includes(word))) {
    return 'offensive';
  }
  const words = normal.split(' ').filter(Boolean);
  if (words.some((word) => BLOCKED_WORDS_SQUEEZED.has(squeeze(word)))) return 'offensive';
  if (words.some((word) => RESERVED.has(word)) || RESERVED.has(glued)) return 'reserved';
  return null;
}

/** What the board shows instead of a hidden name: stable per player, says nothing about them. */
export function maskedPseudo(playerId: string): string {
  return `Player ${playerId.replace(/-/g, '').slice(0, 4).toUpperCase()}`;
}

// --- Reports -----------------------------------------------------------------------------------

export interface ReportInput {
  playerId: string;
  reason: ReportReason;
  note: string | null;
}

const PLAYER_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function parseReportInput(body: unknown): Parsed<ReportInput> {
  if (!isRecord(body)) return { ok: false, error: 'invalid body' };
  if (typeof body.playerId !== 'string' || !PLAYER_ID_RE.test(body.playerId)) return { ok: false, error: 'invalid player' };
  if (typeof body.reason !== 'string' || !(REPORT_REASONS as readonly string[]).includes(body.reason)) {
    return { ok: false, error: 'invalid reason' };
  }
  let note: string | null = null;
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== 'string') return { ok: false, error: 'invalid note' };
    const trimmed = body.note.replace(CONTROL_RE, '').trim();
    if ([...trimmed].length > REPORT_NOTE_MAX) return { ok: false, error: 'invalid note' };
    note = trimmed || null;
  }
  return { ok: true, value: { playerId: body.playerId.toLowerCase(), reason: body.reason as ReportReason, note } };
}

/** The reporter key: the account, or a hash of the address when there is no account (never the address). */
export function reporterKey(userId: string | null, ip: string): string {
  if (userId) return `user:${userId}`;
  return `ip:${createHash('sha256').update(ip).digest('hex').slice(0, 40)}`;
}

export type ReportOutcome =
  | { status: 'recorded'; pseudo: string; openReports: number; autoHidden: boolean }
  | { status: 'not_found' }
  | { status: 'self' }
  | { status: 'too_many' };

/**
 * Records (or updates) one report and hides the name and photo once `REPORT_HIDE_THRESHOLD`
 * distinct reporters have open reports. Run in a transaction.
 */
export async function recordReport(
  db: Queryable,
  reporter: string,
  reporterUserId: string | null,
  input: ReportInput,
): Promise<ReportOutcome> {
  const player = await db.query<{ user_id: string; pseudo: string; name_hidden: boolean; photo_hidden: boolean }>(
    'SELECT user_id, pseudo, name_hidden, photo_hidden FROM leaderboard_players WHERE player_id = $1 AND banned_at IS NULL FOR UPDATE',
    [input.playerId],
  );
  const target = player.rows[0];
  if (!target) return { status: 'not_found' };
  if (reporterUserId !== null && target.user_id === reporterUserId) return { status: 'self' };

  const recent = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM leaderboard_reports WHERE reporter = $1 AND created_at > now() - interval '1 day'`,
    [reporter],
  );
  if ((recent.rows[0]?.count ?? 0) >= REPORTS_PER_DAY) return { status: 'too_many' };

  await db.query(
    `INSERT INTO leaderboard_reports (player_id, reporter, reason, note)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (player_id, reporter) DO UPDATE SET
       reason = excluded.reason, note = excluded.note, created_at = now(), resolved_at = NULL, resolution = NULL`,
    [input.playerId, reporter, input.reason, input.note],
  );
  const open = await db.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM leaderboard_reports WHERE player_id = $1 AND resolved_at IS NULL',
    [input.playerId],
  );
  const openReports = open.rows[0]?.count ?? 0;
  const autoHidden = openReports >= REPORT_HIDE_THRESHOLD && !(target.name_hidden && target.photo_hidden);
  if (autoHidden) {
    await db.query('UPDATE leaderboard_players SET name_hidden = true, photo_hidden = true WHERE player_id = $1', [input.playerId]);
  }
  return { status: 'recorded', pseudo: target.pseudo, openReports, autoHidden };
}

/** The mail sent to the support address for a new report. */
export function reportMailMessage(input: ReportInput, outcome: { pseudo: string; openReports: number; autoHidden: boolean }): string {
  return [
    `Leaderboard report: "${outcome.pseudo}" (${input.reason})`,
    '',
    `Player id: ${input.playerId}`,
    `Open reports on this player: ${outcome.openReports}`,
    outcome.autoHidden ? 'Name and photo are now hidden automatically, pending review.' : null,
    input.note ? `Note: ${input.note}` : null,
    '',
    'Review it in the app: Settings > Admin > Leaderboard reports (within 24 h).',
  ]
    .filter((line) => line !== null)
    .join('\n');
}

// --- Admin review ------------------------------------------------------------------------------

export interface ReportedPlayer {
  playerId: string;
  pseudo: string;
  nameHidden: boolean;
  photoHidden: boolean;
  banned: boolean;
  /** The stored photo as a data URI, so the admin sees what was reported even when it is hidden. */
  avatarDataUri: string | null;
  reports: { reason: ReportReason; note: string | null; createdAt: number }[];
}

interface ReportRow {
  player_id: string;
  pseudo: string;
  name_hidden: boolean;
  photo_hidden: boolean;
  banned_at: Date | string | null;
  avatar_jpeg: Buffer | null;
  reason: ReportReason;
  note: string | null;
  created_ms: string | number;
}

/** Players with open reports, the most reported first. */
export async function listOpenReports(db: Queryable, limit = ADMIN_REPORTS_LIMIT): Promise<ReportedPlayer[]> {
  const { rows } = await db.query<ReportRow>(
    `WITH open AS (
       SELECT player_id, count(*) AS n, max(created_at) AS last FROM leaderboard_reports
       WHERE resolved_at IS NULL GROUP BY player_id ORDER BY n DESC, last DESC LIMIT $1
     )
     SELECT p.player_id, p.pseudo, p.name_hidden, p.photo_hidden, p.banned_at, p.avatar_jpeg,
            r.reason, r.note, (extract(epoch FROM r.created_at) * 1000)::bigint AS created_ms
     FROM open o
     JOIN leaderboard_players p ON p.player_id = o.player_id
     JOIN leaderboard_reports r ON r.player_id = o.player_id AND r.resolved_at IS NULL
     ORDER BY o.n DESC, o.last DESC, p.player_id, r.created_at DESC`,
    [Math.min(Math.max(1, limit), ADMIN_REPORTS_LIMIT)],
  );
  const players: ReportedPlayer[] = [];
  for (const row of rows) {
    let player = players[players.length - 1];
    if (!player || player.playerId !== row.player_id) {
      player = {
        playerId: row.player_id,
        pseudo: row.pseudo,
        nameHidden: row.name_hidden,
        photoHidden: row.photo_hidden,
        banned: row.banned_at !== null,
        avatarDataUri: row.avatar_jpeg ? `data:image/jpeg;base64,${Buffer.from(row.avatar_jpeg).toString('base64')}` : null,
        reports: [],
      };
      players.push(player);
    }
    player.reports.push({ reason: row.reason, note: row.note, createdAt: Number(row.created_ms) });
  }
  return players;
}

export function parseModerationAction(body: unknown): Parsed<ModerationAction> {
  const action = isRecord(body) ? body.action : undefined;
  return typeof action === 'string' && (MODERATION_ACTIONS as readonly string[]).includes(action)
    ? { ok: true, value: action as ModerationAction }
    : { ok: false, error: 'invalid action' };
}

/** Fixed SET clause per action: never built from input. */
const ACTION_SQL: Record<ModerationAction, string> = {
  hide_name: 'name_hidden = true',
  // The photo itself is dropped: nothing reported stays stored.
  hide_photo: 'photo_hidden = true, avatar_jpeg = NULL, avatar_version = NULL',
  ban: 'banned_at = now(), name_hidden = true, photo_hidden = true, avatar_jpeg = NULL, avatar_version = NULL',
  // Reports were unfounded: what the automatic hiding covered is shown again.
  dismiss: 'name_hidden = false, photo_hidden = false',
  restore: 'name_hidden = false, photo_hidden = false, banned_at = NULL',
};

/** Applies the decision and closes every open report on the player. False when the player is unknown. */
export async function moderatePlayer(db: Queryable, playerId: string, action: ModerationAction): Promise<boolean> {
  const { rows } = await db.query(`UPDATE leaderboard_players SET ${ACTION_SQL[action]} WHERE player_id = $1 RETURNING player_id`, [
    playerId,
  ]);
  if (rows.length === 0) return false;
  await db.query(
    'UPDATE leaderboard_reports SET resolved_at = now(), resolution = $2 WHERE player_id = $1 AND resolved_at IS NULL',
    [playerId, action],
  );
  return true;
}

/** True when the account was banned from the leaderboard. */
export async function isBanned(db: Queryable, userId: string): Promise<boolean> {
  const { rows } = await db.query('SELECT 1 FROM leaderboard_players WHERE user_id = $1 AND banned_at IS NOT NULL', [userId]);
  return rows.length > 0;
}
