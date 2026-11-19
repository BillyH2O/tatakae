import { useSyncExternalStore } from 'react';

import { type SyncState, syncStatus } from '../services/sync/syncStatus';

/** Progress of the last cloud sync on this device (idle until the first run). */
export function useSyncState(): SyncState {
  return useSyncExternalStore(syncStatus.subscribe, syncStatus.get);
}
