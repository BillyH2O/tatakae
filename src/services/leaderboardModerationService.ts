import { APP_STATE_KEYS } from '../config/appStateKeys';
import { appStateRepo } from '../db/repositories/keyValue';
import type { SqlDb } from '../db/SqlDb';
import {
  type BlockedPlayer,
  cleanReportNote,
  parseBlockedPlayers,
  type ReportReason,
  withBlocked,
  withoutBlocked,
} from '../domain/leaderboardModeration';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';
import { postLeaderboardReport } from './leaderboard/leaderboardApi';
import { EventQuestApiError } from './questBoard/eventQuestApi';
import { AuthError, authClient } from './sync/authClient';

/** Players blocked on this phone, newest first. */
export async function getBlockedPlayers(db: SqlDb): Promise<BlockedPlayer[]> {
  return parseBlockedPlayers(await appStateRepo.get<unknown>(db, APP_STATE_KEYS.leaderboardBlocked));
}

/** Hides a player from every board on this phone at once (no network needed). */
export async function blockPlayer(db: SqlDb, clock: Clock, player: { playerId: string; pseudo: string }): Promise<void> {
  const list = withBlocked(await getBlockedPlayers(db), { ...player, blockedAt: clock.now() });
  await appStateRepo.set(db, APP_STATE_KEYS.leaderboardBlocked, list, clock.now());
  dataEvents.emit('leaderboard');
}

export async function unblockPlayer(db: SqlDb, clock: Clock, playerId: string): Promise<void> {
  const list = withoutBlocked(await getBlockedPlayers(db), playerId);
  await appStateRepo.set(db, APP_STATE_KEYS.leaderboardBlocked, list, clock.now());
  dataEvents.emit('leaderboard');
}

export type ReportOutcome = 'sent' | 'offline' | 'too_soon' | 'gone' | 'failed';

export interface ReportDeps {
  post?: (body: { playerId: string; reason: ReportReason; note: string | null }, signedIn: boolean) => Promise<void>;
  /** Whether a session can sign the request (an account is optional to report). */
  hasSession?: () => Promise<boolean>;
}

async function sessionAvailable(): Promise<boolean> {
  try {
    await authClient.getJwt();
    return true;
  } catch {
    return false;
  }
}

/** Sends a report to the moderators. Never throws: the outcome says what to tell the player. */
export async function reportPlayer(
  playerId: string,
  reason: ReportReason,
  note: string,
  deps: ReportDeps = {},
): Promise<ReportOutcome> {
  const signedIn = await (deps.hasSession ?? sessionAvailable)();
  try {
    await (deps.post ?? postLeaderboardReport)({ playerId, reason, note: cleanReportNote(note) }, signedIn);
    return 'sent';
  } catch (error) {
    if (error instanceof AuthError) return error.code === 'network' ? 'offline' : 'failed';
    if (error instanceof EventQuestApiError) {
      if (error.code === 'too_soon') return 'too_soon';
      if (error.code === 'not_found') return 'gone';
    }
    return 'failed';
  }
}

/** What the server refused when joining, in words the player can act on. */
export type JoinRefusal = 'pseudo_rejected' | 'banned' | null;

export function joinRefusal(error: unknown): JoinRefusal {
  if (error instanceof EventQuestApiError && error.code === 'invalid' && error.message === 'pseudo_rejected') {
    return 'pseudo_rejected';
  }
  if (error instanceof EventQuestApiError && error.code === 'forbidden') return 'banned';
  return null;
}
