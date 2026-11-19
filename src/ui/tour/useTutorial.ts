import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { APP_STATE_KEYS, type TabHintId, type TutorialStatus } from '../../config/appStateKeys';
import { appStateRepo } from '../../db/repositories/keyValue';
import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';

/**
 * Guided tour of Home, plus the one-time tip on each tab (`useTabHints`). Onboarding writes `'pending'`
 * with the profile; the tour clears it when it is
 * finished or skipped, and Settings can queue it again. `null` until the saved value is read.
 */
let current: TutorialStatus | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function emit(next: TutorialStatus) {
  current = next;
  loaded = true;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => current;

/** Updates the in-memory status after a write made elsewhere (onboarding saves it in its transaction). */
export function primeTutorialStatus(status: TutorialStatus): void {
  emit(status);
}

export function useTutorial() {
  const db = useDb();
  const status = useSyncExternalStore(subscribe, read, read);

  useEffect(() => {
    if (loaded) return;
    let cancelled = false;
    void appStateRepo
      .get<TutorialStatus>(db, APP_STATE_KEYS.tutorial)
      .catch(() => null)
      .then((stored) => {
        if (cancelled || loaded) return;
        emit(stored === 'pending' ? 'pending' : 'done');
      });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const write = useCallback(
    (next: TutorialStatus) => {
      emit(next);
      void db.transaction(async (tx) => {
        await appStateRepo.set<TutorialStatus>(tx, APP_STATE_KEYS.tutorial, next, systemClock.now());
      });
    },
    [db],
  );

  const finish = useCallback(() => write('done'), [write]);
  const replay = useCallback(() => {
    // A replay starts over completely: the tab tips come back too.
    emit('pending');
    emitHints([]);
    void db.transaction(async (tx) => {
      const now = systemClock.now();
      await appStateRepo.set<TutorialStatus>(tx, APP_STATE_KEYS.tutorial, 'pending', now);
      await appStateRepo.set<TabHintId[]>(tx, APP_STATE_KEYS.tabHintsSeen, [], now);
    });
  }, [db]);

  return { pending: status === 'pending', loaded: status !== null, finish, replay };
}

/** Tabs whose one-time tip was dismissed. `null` until the saved value is read. */
let hintsSeen: readonly TabHintId[] | null = null;
const hintListeners = new Set<() => void>();

function emitHints(next: readonly TabHintId[]) {
  hintsSeen = next;
  hintListeners.forEach((listener) => listener());
}

function subscribeHints(listener: () => void) {
  hintListeners.add(listener);
  return () => {
    hintListeners.delete(listener);
  };
}

const readHints = () => hintsSeen;

export function useTabHints() {
  const db = useDb();
  const seen = useSyncExternalStore(subscribeHints, readHints, readHints);

  useEffect(() => {
    if (hintsSeen !== null) return;
    let cancelled = false;
    void appStateRepo
      .get<TabHintId[]>(db, APP_STATE_KEYS.tabHintsSeen)
      .catch(() => null)
      .then((stored) => {
        if (cancelled || hintsSeen !== null) return;
        emitHints(Array.isArray(stored) ? stored : []);
      });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const dismiss = useCallback(
    (id: TabHintId) => {
      const next = [...(hintsSeen ?? []).filter((value) => value !== id), id];
      emitHints(next);
      void db.transaction(async (tx) => {
        await appStateRepo.set<TabHintId[]>(tx, APP_STATE_KEYS.tabHintsSeen, next, systemClock.now());
      });
    },
    [db],
  );

  return { seen, dismiss };
}
