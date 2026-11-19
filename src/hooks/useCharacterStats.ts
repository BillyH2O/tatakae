import { useCallback } from 'react';

import { listCategories, listCategoryActivity } from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import { type CategoryStat, computeCategoryStats } from '../domain/categoryStats';
import type { PeriodRange } from '../domain/stats';
import { addDays } from '../domain/time/localDate';
import type { LocalDate } from '../domain/types';
import { useQuery } from './useQuery';

/**
 * Character stats of the visible categories for a Stats period. Levels are lifetime totals, read at
 * the end of the period (now, if it is not over); `previousLevel` is the level at its start.
 */
export function useCharacterStats(range: PeriodRange, today: LocalDate): CategoryStat[] | undefined {
  const endCut = range.to < today ? addDays(range.to, 1) : null;
  const startCut = range.from;
  const fetcher = useCallback(
    async (db: SqlDb) => {
      const [categories, now, before] = await Promise.all([
        listCategories(db),
        listCategoryActivity(db, endCut ?? undefined),
        listCategoryActivity(db, startCut),
      ]);
      return computeCategoryStats(categories, now, before);
    },
    [endCut, startCut],
  );
  return useQuery(['categories', 'sessions', 'quests', 'xp'], fetcher, `characterStats:${startCut}:${endCut ?? 'now'}`).data;
}
