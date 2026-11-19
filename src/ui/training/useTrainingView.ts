import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { appStateRepo } from '../../db/repositories/keyValue';
import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';

/** Training menu as a list of cards or as the immersive village map. */
export type TrainingView = 'cards' | 'immersive';

// Shared so the root shell can drop its header while the Training map is shown.
let current: TrainingView = 'cards';
let loaded = false;
const listeners = new Set<() => void>();

function emit(next: TrainingView) {
  current = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => current;

export function useTrainingView() {
  const db = useDb();
  const view = useSyncExternalStore(subscribe, read, read);

  useEffect(() => {
    if (loaded) return;
    loaded = true;
    void appStateRepo.get<TrainingView | null>(db, APP_STATE_KEYS.trainingView).then((stored) => {
      if (stored === 'cards' || stored === 'immersive') emit(stored);
    });
  }, [db]);

  const setView = useCallback(
    (next: TrainingView) => {
      emit(next);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.trainingView, next, systemClock.now());
      });
    },
    [db],
  );

  return [view, setView] as const;
}
