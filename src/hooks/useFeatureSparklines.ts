import { useCallback, useMemo } from 'react';

import { listJournalDays, listWhyDomains } from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import { journalCompletion } from '../domain/journal';
import { journalCompletionSpark, sparkDataSpan } from '../domain/sparkline';
import type { PeriodRange } from '../domain/stats';
import type { LocalDate } from '../domain/types';
import { type ChecklistProgress, treeStepTotals } from '../domain/whyProgress';
import { useBlockerStats } from './useBlockerStats';
import { useQuery } from './useQuery';
import { useGoalContext } from './useStats';
import type { SparkResult } from './useSummarySparklines';

export interface FeatureSparklines {
  /** Enforced blocking time in the period. `unavailable`: no native blocking here and nothing recorded. */
  blocker: SparkResult & { sec: number | null; unavailable: boolean };
  /** Complete entries out of the days so far, like a daily habit. */
  journal: SparkResult & { totals: { done: number; planned: number } | null };
  /** Steps checked across every tree. Not tied to the period: steps keep no completion date. */
  skills: { status: SparkResult['status']; totals: ChecklistProgress | null };
}

const LOADING: SparkResult = { status: 'loading', metric: null };

/** Summary tiles of the other features (App Blocker, journal, skill trees) for the selected period. */
export function useFeatureSparklines(range: PeriodRange, today: LocalDate): FeatureSparklines {
  const { period, from, to } = range;
  const span = useMemo(() => sparkDataSpan({ period, from, to }), [period, from, to]);
  const goals = useGoalContext();
  const firstTracked = goals ? goals.profileStart : undefined;

  const blockerState = useBlockerStats(range, today);
  const journalFetcher = useCallback((db: SqlDb) => listJournalDays(db, span.from, span.to), [span.from, span.to]);
  const journalState = useQuery(['journal'], journalFetcher);
  const treesState = useQuery(['why'], listWhyDomains);

  const blocker = useMemo<FeatureSparklines['blocker']>(
    () => ({
      status: blockerState.status,
      metric: blockerState.data?.timeSpark ?? null,
      sec: blockerState.data?.blockedSec ?? null,
      unavailable: blockerState.unavailable,
    }),
    [blockerState],
  );

  const journal = useMemo<FeatureSparklines['journal']>(() => {
    if (journalState.error) return { status: 'error', metric: null, totals: null };
    const days = journalState.data;
    if (!days || firstTracked === undefined) return { ...LOADING, totals: null };
    return {
      status: 'ready',
      metric: journalCompletionSpark(days, { period, from, to }, today, firstTracked),
      totals: journalCompletion(days, from, to, today, firstTracked),
    };
  }, [journalState.data, journalState.error, firstTracked, period, from, to, today]);

  const skills = useMemo<FeatureSparklines['skills']>(() => {
    if (treesState.error) return { status: 'error', totals: null };
    if (!treesState.data) return { status: 'loading', totals: null };
    return { status: 'ready', totals: treeStepTotals(treesState.data) };
  }, [treesState.data, treesState.error]);

  return useMemo(() => ({ blocker, journal, skills }), [blocker, journal, skills]);
}
