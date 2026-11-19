import { useCallback, useState } from 'react';

import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { appStateRepo } from '../../db/repositories/keyValue';
import type { SqlDb } from '../../db/SqlDb';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { systemClock } from '../../services/clock';
import { DEFAULT_HOME_LAYOUT, type HomeLayoutId, nextHomeLayout, parseHomeLayout } from './types';

async function loadHomeLayout(db: SqlDb) {
  const stored = await appStateRepo.get<HomeLayoutId>(db, APP_STATE_KEYS.homeLayoutVariant);
  return parseHomeLayout(stored);
}

/** Persisted home layout variant (`1`–`3`). Switching is instant; the write happens in the background. */
export function useHomeLayout(): {
  layout: HomeLayoutId | undefined;
  cycleLayout: () => void;
  setLayout: (next: HomeLayoutId) => void;
} {
  const db = useDb();
  const stored = useQuery(['settings'], loadHomeLayout).data;
  const [picked, setPicked] = useState<HomeLayoutId | undefined>(undefined);
  const layout = picked ?? stored;

  const persistLayout = useCallback(
    (next: HomeLayoutId) => {
      setPicked(next);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.homeLayoutVariant, next, systemClock.now());
      });
    },
    [db],
  );

  const cycleLayout = useCallback(() => {
    persistLayout(nextHomeLayout(layout ?? DEFAULT_HOME_LAYOUT));
  }, [layout, persistLayout]);

  const setLayout = useCallback(
    (next: HomeLayoutId) => {
      persistLayout(next);
    },
    [persistLayout],
  );

  return { layout, cycleLayout, setLayout };
}
