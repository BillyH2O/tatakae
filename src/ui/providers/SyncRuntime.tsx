import { useEffect } from 'react';
import { AppState } from 'react-native';

import { syncRepo } from '../../db/repositories/syncOutbox';
import { useDatabaseMode } from '../../hooks/useDatabaseMode';
import { useDb } from '../../hooks/useDb';
import { dataEvents } from '../../services/dataEvents';
import { syncNow } from '../../services/sync/syncStatus';

/** Quiet time after the last local write before syncing, so a burst of edits makes one request. */
const DEBOUNCE_MS = 15_000;

/**
 * Background cloud sync: on launch, when the app comes back to the foreground, and shortly after
 * local writes. Does nothing without an account (sync disabled) or in demo mode.
 */
export function SyncRuntime() {
  const db = useDb();
  const { isDemo } = useDatabaseMode();

  useEffect(() => {
    if (isDemo) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const trigger = async () => {
      if ((await syncRepo.getMeta(db)).enabled) await syncNow(db);
    };
    const later = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void trigger(), DEBOUNCE_MS);
    };

    void trigger();
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') void trigger();
    });
    const unsubscribe = dataEvents.subscribe(later);
    return () => {
      if (timer) clearTimeout(timer);
      appState.remove();
      unsubscribe();
    };
  }, [db, isDemo]);

  return null;
}
