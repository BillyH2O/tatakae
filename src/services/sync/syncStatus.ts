import type { SqlDb } from '../../db/SqlDb';
import { systemClock } from '../clock';
import { AuthError } from './authClient';
import { httpTransport } from './httpTransport';
import { runSync } from './syncService';

export type SyncState =
  | { kind: 'idle' }
  | { kind: 'syncing' }
  | { kind: 'done'; at: number }
  | { kind: 'error'; code: AuthError['code'] };

let state: SyncState = { kind: 'idle' };
const listeners = new Set<() => void>();

function set(next: SyncState) {
  state = next;
  for (const l of listeners) l();
}

/** Runs a sync against the deployed API and publishes its progress for the UI. Never throws. */
export async function syncNow(db: SqlDb): Promise<void> {
  set({ kind: 'syncing' });
  try {
    await runSync(db, httpTransport, systemClock);
    set({ kind: 'done', at: systemClock.now() });
  } catch (err) {
    set({ kind: 'error', code: err instanceof AuthError ? err.code : 'unknown' });
  }
}

/** Store surface for `useSyncState`. */
export const syncStatus = {
  get: (): SyncState => state,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
