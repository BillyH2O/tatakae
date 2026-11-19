import { useCallback, useEffect, useMemo, useState } from 'react';

import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { appStateRepo } from '../../db/repositories/keyValue';
import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';
import type { TrainingFeatureId } from './catalog';
import { trainingWorldSpots, type TrainingWorldSpot } from './world';

type SpotOverrides = Partial<Record<TrainingFeatureId, { x: number; y: number }>>;

/** Map spots with the positions the user dragged them to, saved in `app_state`. */
export function useTrainingSpots() {
  const db = useDb();
  const [overrides, setOverrides] = useState<SpotOverrides>({});

  useEffect(() => {
    let cancelled = false;
    void appStateRepo.get<SpotOverrides | null>(db, APP_STATE_KEYS.trainingWorldSpots).then((stored) => {
      if (!cancelled && stored && typeof stored === 'object') setOverrides(stored);
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const save = useCallback(
    (next: SpotOverrides) => {
      setOverrides(next);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.trainingWorldSpots, next, systemClock.now());
      });
    },
    [db],
  );

  const spots = useMemo<readonly TrainingWorldSpot[]>(
    () => trainingWorldSpots.map((spot) => ({ ...spot, ...overrides[spot.id] })),
    [overrides],
  );

  const move = useCallback(
    (id: TrainingFeatureId, x: number, y: number) => save({ ...overrides, [id]: { x, y } }),
    [overrides, save],
  );

  const reset = useCallback(() => save({}), [save]);

  return { spots, move, reset, customized: Object.keys(overrides).length > 0 };
}
