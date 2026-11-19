import type { SqlDb } from '../../db/SqlDb';
import { getProfile } from '../../db/repositories';
import { syncRepo } from '../../db/repositories/syncOutbox';
import { track } from '../analytics';
import { type Clock, systemClock } from '../clock';
import { leaveLeaderboard } from '../leaderboardService';
import { send } from '../questBoard/eventQuestApi';
import { AuthError, authClient } from './authClient';
import { disableSync } from './syncService';
import { syncNow, syncStatus } from './syncStatus';

/** Where to go once signed in: back to the account screen, or into the restored save. */
export type AfterSignIn = 'account' | 'home';

/**
 * Links this device to the account that just signed in and queues all local data.
 * - Device with a save: the first sync runs in the background (shown on the account screen).
 * - Device without one (signed in from the title screen): waits for the first sync, so the save
 *   is restored before leaving; throws if it could not be fetched.
 */
export async function linkDevice(db: SqlDb): Promise<AfterSignIn> {
  const fresh = !(await getProfile(db));
  await db.transaction((tx) => syncRepo.setEnabled(tx, true, systemClock.now()));
  track({ name: 'account_linked', props: { restoredSave: fresh } });
  if (!fresh) {
    void syncNow(db);
    return 'account';
  }
  await syncNow(db);
  const state = syncStatus.get();
  if (state.kind === 'error') throw new AuthError(state.code);
  return 'home';
}

/** Stops syncing and ends the session. Local data and the cloud copy are both kept. */
export async function signOutOfCloud(db: SqlDb): Promise<void> {
  await disableSync(db, systemClock);
  await authClient.signOut();
}

export interface DeleteAccountDeps {
  /** The server call; tests replace it. */
  deleteRemote?: () => Promise<void>;
  clock?: Clock;
}

/** `DELETE /me/account`: the server erases the account, the cloud save and the leaderboard player. */
export async function deleteRemoteAccount(): Promise<void> {
  await send('/me/account', { method: 'DELETE', signedIn: true });
}

/**
 * Deletes the cloud account for good. The server goes first: if it fails (offline, error), nothing
 * changes here and the error is thrown. Then this device stops syncing, forgets its leaderboard
 * membership and signs out. The save on this device is kept, playable without an account.
 */
export async function deleteCloudAccount(db: SqlDb, deps: DeleteAccountDeps = {}): Promise<void> {
  const clock = deps.clock ?? systemClock;
  await (deps.deleteRemote ?? deleteRemoteAccount)();
  await disableSync(db, clock);
  // The server already removed the player: only the local membership and cached rows go.
  await leaveLeaderboard(db, clock, { leave: async () => undefined });
  await authClient.signOut();
}
