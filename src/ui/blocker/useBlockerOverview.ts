import { useCallback } from 'react';

import type { SqlDb } from '../../db/SqlDb';
import { useQuery } from '../../hooks/useQuery';
import { loadBlockerOverview } from '../../services/blockerService';
import { systemClock } from '../../services/clock';

const TOPICS = ['blocker', 'sessions', 'settings'] as const;

/** Status, configuration and native state of the App Blocker, refreshed after every blocker write. */
export function useBlockerOverview() {
  const fetcher = useCallback((db: SqlDb) => loadBlockerOverview(db, systemClock), []);
  return useQuery(TOPICS, fetcher);
}
