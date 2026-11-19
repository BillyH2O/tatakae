import { useCallback, useEffect, useState } from 'react';

import type { SqlDb } from '../db/SqlDb';
import type { DataTopic } from '../services/dataEvents';
import { peekQuery, type QueryKey, type QuerySnapshot, refetchQuery, subscribeQuery } from './queryCache';
import { useDb } from './useDb';
import { useScreenActive } from './useScreenActive';

export interface QueryState<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
  refresh: () => void;
}

/**
 * Runs `fetcher` on mount and again whenever one of `topics` is emitted on `dataEvents` (after a
 * write). `fetcher` must be referentially stable (wrap it in `useCallback` with its inputs as
 * dependencies) so that changing inputs trigger a refetch; the previous data stays shown meanwhile.
 *
 * Every component reading the same `fetcher` (or the same `key`, which must encode all of the
 * fetcher's inputs) shares one result and one SQL read. In a screen that is not shown, a write only
 * marks the result outdated: it is read again when the screen comes back.
 */
export function useQuery<T>(
  topics: readonly DataTopic[],
  fetcher: (db: SqlDb) => Promise<T>,
  key?: string,
): QueryState<T> {
  const db = useDb();
  const active = useScreenActive();
  const cacheKey: QueryKey = key ?? fetcher;
  const [state, setState] = useState<QuerySnapshot<T>>(() => peekQuery<T>(db, cacheKey));
  const topicsKey = topics.join(',');

  useEffect(() => {
    const wanted = (topicsKey ? topicsKey.split(',') : []) as DataTopic[];
    return subscribeQuery(db, cacheKey, fetcher, wanted, active, setState);
  }, [db, cacheKey, fetcher, topicsKey, active]);

  const refresh = useCallback(() => refetchQuery(db, cacheKey), [db, cacheKey]);
  return { ...state, refresh };
}
