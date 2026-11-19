import type { LeaderboardMetric, LeaderboardPeriod, LeaderboardPeriodStats } from '../../domain/leaderboard';
import type { ModerationAction, ReportReason } from '../../domain/leaderboardModeration';
import { send } from '../questBoard/eventQuestApi';

/** What the player sends: their three periods, pseudo, XP and, when it changed, the photo. */
export interface LeaderboardSnapshotBody {
  pseudo: string;
  totalXp: number;
  stats: readonly LeaderboardPeriodStats[];
  /** Absent: keep the photo on the server. `null`: remove it (the app logo is shown). */
  avatar?: { version: string; jpegBase64: string } | null;
}

const boardQuery = (period: LeaderboardPeriod, key: string, metric: LeaderboardMetric) =>
  `period=${period}&key=${encodeURIComponent(key)}&metric=${metric}`;

/** Public: the top of one board. No account needed. */
export function fetchLeaderboardBoard(period: LeaderboardPeriod, key: string, metric: LeaderboardMetric): Promise<unknown> {
  return send(`/leaderboard?${boardQuery(period, key, metric)}`);
}

/** The signed-in player's own row in one board (`me: null` when they have not joined). */
export function fetchMyLeaderboardRank(period: LeaderboardPeriod, key: string, metric: LeaderboardMetric): Promise<unknown> {
  return send(`/me/leaderboard?${boardQuery(period, key, metric)}`, { signedIn: true });
}

export async function putLeaderboardSnapshot(body: LeaderboardSnapshotBody): Promise<{ playerId: string | null }> {
  const answer = await send<{ playerId?: unknown }>('/me/leaderboard', {
    method: 'PUT',
    body: JSON.stringify(body),
    signedIn: true,
  });
  return { playerId: typeof answer.playerId === 'string' ? answer.playerId : null };
}

/** Leaves the ranking: the server deletes the player's rows and photo. */
export async function leaveLeaderboardBoard(): Promise<void> {
  await send('/me/leaderboard', { method: 'DELETE', signedIn: true });
}

/** Reports a player. Public route: `signedIn` only attaches the account when there is one. */
export async function postLeaderboardReport(
  body: { playerId: string; reason: ReportReason; note: string | null },
  signedIn: boolean,
): Promise<void> {
  await send('/leaderboard/reports', { method: 'POST', body: JSON.stringify(body), signedIn });
}

/** Admin review of reported players (same admin rule as the event quests). */
export const leaderboardModerationAdminApi = {
  list: (): Promise<unknown> => send('/admin/leaderboard/reports', { signedIn: true }),
  moderate: (playerId: string, action: ModerationAction): Promise<unknown> =>
    send(`/admin/leaderboard/players/${encodeURIComponent(playerId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ action }),
      signedIn: true,
    }),
};
