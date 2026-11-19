import { useCallback, useMemo } from 'react';

import type { SqlDb } from '../db/SqlDb';
import {
  blockedSecBetween,
  blockedSecBySource,
  blockSecondsByDay,
  completedBlocksByDay,
} from '../domain/blocker/stats';
import { focusSpark, type MetricSpark, sparkDataSpan } from '../domain/sparkline';
import { type GoalContext, type HistogramBar, histogramBars, type PeriodRange } from '../domain/stats';
import type { LocalDate } from '../domain/types';
import { loadBlockEntriesSince } from '../services/blockerService';
import { systemClock } from '../services/clock';
import { useQuery } from './useQuery';
import { useGoalContext } from './useStats';

/** Blocking has no daily goal: bars show the raw volume. */
const NO_GOALS: GoalContext = { profileStart: null, dailyGoals: [], weeklyGoals: [] };

export interface BlockerPeriodStats {
  /** Enforced blocking time in the period. */
  blockedSec: number;
  /** Completed blocks started in the period. */
  completed: number;
  /** Blocked time per day, compared with the previous equivalent period. */
  timeSpark: MetricSpark;
  /** Completed blocks per day, compared with the previous equivalent period. */
  countSpark: MetricSpark;
  bars: HistogramBar[];
  bySource: { manual: number; pomodoro: number };
}

export interface BlockerStatsState {
  status: 'loading' | 'error' | 'ready';
  /** No native blocking on this device and nothing recorded: show "not available", never a measured-looking 0. */
  unavailable: boolean;
  data: BlockerPeriodStats | null;
}

/**
 * Confirmed blocking (manual blocks and Pomodoro focus with blocking) for one Statistics period.
 * The Summary tile and the Blocker tab read the same figures.
 */
export function useBlockerStats(range: PeriodRange, today: LocalDate): BlockerStatsState {
  const { period, from, to } = range;
  const span = useMemo(() => sparkDataSpan({ period, from, to }), [period, from, to]);
  const goals = useGoalContext();
  const firstTracked = goals ? goals.profileStart : undefined;

  const fetcher = useCallback((db: SqlDb) => loadBlockEntriesSince(db, systemClock, span.from), [span.from]);
  const state = useQuery(['blocker', 'sessions'], fetcher);

  return useMemo<BlockerStatsState>(() => {
    if (state.error) return { status: 'error', unavailable: false, data: null };
    if (!state.data || firstTracked === undefined) return { status: 'loading', unavailable: false, data: null };
    const { entries, available } = state.data;
    const current = { period, from, to };
    const byDay = blockSecondsByDay(entries);
    const countByDay = completedBlocksByDay(entries);
    let completed = 0;
    for (const [day, count] of countByDay) if (day >= from && day <= to) completed += count;
    return {
      status: 'ready',
      unavailable: !available && entries.length === 0,
      data: {
        blockedSec: blockedSecBetween(byDay, from, to),
        completed,
        // focusSpark is a plain per-day sum: it fits blocked seconds and block counts alike.
        timeSpark: focusSpark(byDay, current, today, firstTracked),
        countSpark: focusSpark(countByDay, current, today, firstTracked),
        bars: histogramBars(current, today, byDay, NO_GOALS),
        bySource: blockedSecBySource(entries, from, to),
      },
    };
  }, [state.data, state.error, firstTracked, period, from, to, today]);
}
