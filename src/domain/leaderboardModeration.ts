/**
 * Leaderboard moderation on the device (App Store guideline 1.2): players blocked on this phone,
 * report reasons, and the admin review list read from `GET /admin/leaderboard/reports`.
 * The server side is `server/api/src/moderation.ts`.
 */

export const REPORT_REASONS = ['name', 'photo', 'cheating', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const MODERATION_ACTIONS = ['hide_name', 'hide_photo', 'ban', 'dismiss'] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

/** Same bound as the server (`REPORT_NOTE_MAX`). */
export const REPORT_NOTE_MAX = 280;

/** A player hidden from this phone's boards. The name is kept to list them for unblocking. */
export interface BlockedPlayer {
  playerId: string;
  pseudo: string;
  blockedAt: number;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The stored block list, keeping only well-formed rows (newest first, one per player). */
export function parseBlockedPlayers(raw: unknown): BlockedPlayer[] {
  if (!Array.isArray(raw)) return [];
  const out: BlockedPlayer[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const { playerId, pseudo, blockedAt } = item;
    if (typeof playerId !== 'string' || playerId.length === 0 || playerId.length > 64) continue;
    if (typeof pseudo !== 'string' || typeof blockedAt !== 'number' || !Number.isFinite(blockedAt)) continue;
    if (out.some((other) => other.playerId === playerId)) continue;
    out.push({ playerId, pseudo, blockedAt });
  }
  return out.sort((a, b) => b.blockedAt - a.blockedAt);
}

/** Adds (or refreshes) a block. */
export function withBlocked(list: readonly BlockedPlayer[], player: BlockedPlayer): BlockedPlayer[] {
  return [player, ...list.filter((other) => other.playerId !== player.playerId)];
}

export function withoutBlocked(list: readonly BlockedPlayer[], playerId: string): BlockedPlayer[] {
  return list.filter((other) => other.playerId !== playerId);
}

/** Board rows minus the blocked players. Ranks stay the server's: a blocked player leaves a gap. */
export function hideBlocked<T extends { playerId: string }>(entries: readonly T[], blocked: readonly BlockedPlayer[]): T[] {
  if (blocked.length === 0) return [...entries];
  const ids = new Set(blocked.map((player) => player.playerId));
  return entries.filter((entry) => !ids.has(entry.playerId));
}

/** Trimmed note, or null when empty; refused (null) past the server bound is the caller's call. */
export function cleanReportNote(note: string): string | null {
  const trimmed = note.trim();
  return trimmed ? [...trimmed].slice(0, REPORT_NOTE_MAX).join('') : null;
}

// --- Admin review ------------------------------------------------------------------------------

export interface ReportedPlayer {
  playerId: string;
  pseudo: string;
  nameHidden: boolean;
  photoHidden: boolean;
  banned: boolean;
  avatarDataUri: string | null;
  reports: { reason: ReportReason; note: string | null; createdAt: number }[];
}

const isReason = (v: unknown): v is ReportReason => typeof v === 'string' && (REPORT_REASONS as readonly string[]).includes(v);

/** `{ players }` from the admin endpoint; malformed rows are dropped. */
export function parseReportedPlayers(payload: unknown): ReportedPlayer[] {
  const players = isRecord(payload) && Array.isArray(payload.players) ? payload.players : [];
  const out: ReportedPlayer[] = [];
  for (const item of players) {
    if (!isRecord(item) || typeof item.playerId !== 'string' || typeof item.pseudo !== 'string') continue;
    const avatar = item.avatarDataUri;
    const reports = Array.isArray(item.reports)
      ? item.reports.flatMap((report) =>
          isRecord(report) && isReason(report.reason) && typeof report.createdAt === 'number'
            ? [{ reason: report.reason, note: typeof report.note === 'string' ? report.note : null, createdAt: report.createdAt }]
            : [],
        )
      : [];
    out.push({
      playerId: item.playerId,
      pseudo: item.pseudo,
      nameHidden: item.nameHidden === true,
      photoHidden: item.photoHidden === true,
      banned: item.banned === true,
      avatarDataUri: typeof avatar === 'string' && avatar.startsWith('data:image/jpeg;base64,') ? avatar : null,
      reports,
    });
  }
  return out;
}
