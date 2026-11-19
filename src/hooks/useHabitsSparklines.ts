import { useCallback, useMemo } from 'react';

import { listHabits, listOccurrencesBetween } from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import {
  activeHabitCountOn,
  habitBestStreakAsOf,
  habitCurrentStreakAsOf,
  habitProgressOverRange,
  maxHabitCurrentStreakAsOf,
} from '../domain/habits';
import {
  habitActiveCountSpark,
  habitBestStreakSpark,
  habitCompletionSpark,
  habitCurrentStreakSpark,
  habitStreakSpark,
  sparkDataSpan,
  type MetricSpark,
} from '../domain/sparkline';
import type { PeriodRange } from '../domain/stats';
import type { Habit, HabitOccurrence, LocalDate } from '../domain/types';
import { useGoalContext } from './useStats';
import { useQuery } from './useQuery';

export interface SparkResult {
  status: 'loading' | 'error' | 'ready';
  metric: MetricSpark | null;
}

export interface HabitsSparklines {
  completion: SparkResult & { totals: { done: number; planned: number } | null };
  activeCount: SparkResult & { count: number | null };
  streak: SparkResult & { days: number | null };
}

const LOADING: SparkResult = { status: 'loading', metric: null };

async function loadHabitRangeContext(db: SqlDb, from: LocalDate, to: LocalDate) {
  const [habits, occurrences] = await Promise.all([listHabits(db), listOccurrencesBetween(db, from, to)]);
  return { habits, occurrences };
}

/** Sparklines for the three Habits KPI cards (completions, active count, best current streak). */
export function useHabitsSparklines(range: PeriodRange, today: LocalDate): HabitsSparklines {
  const { period, from, to } = range;
  const span = useMemo(() => sparkDataSpan({ period, from, to }), [period, from, to]);
  const goals = useGoalContext();
  const fetcher = useCallback((db: SqlDb) => loadHabitRangeContext(db, span.from, span.to), [span.from, span.to]);
  const query = useQuery(['quests'], fetcher);
  const firstTracked = goals ? goals.profileStart : undefined;
  const periodEnd = to < today ? to : today;

  const completion = useMemo<HabitsSparklines['completion']>(() => {
    if (query.error) return { status: 'error', metric: null, totals: null };
    if (!query.data || firstTracked === undefined) return { ...LOADING, totals: null };
    const totals = habitProgressOverRange(query.data.habits, query.data.occurrences, from, to, today);
    return {
      status: 'ready',
      metric: habitCompletionSpark(query.data.habits, query.data.occurrences, { period, from, to }, today, firstTracked),
      totals,
    };
  }, [query.data, query.error, firstTracked, period, from, to, today]);

  const activeCount = useMemo<HabitsSparklines['activeCount']>(() => {
    if (query.error) return { status: 'error', metric: null, count: null };
    if (!query.data || firstTracked === undefined) return { ...LOADING, count: null };
    return {
      status: 'ready',
      metric: habitActiveCountSpark(query.data.habits, { period, from, to }, today, firstTracked),
      count: activeHabitCountOn(query.data.habits, periodEnd),
    };
  }, [query.data, query.error, firstTracked, period, from, to, today, periodEnd]);

  const streak = useMemo<HabitsSparklines['streak']>(() => {
    if (query.error) return { status: 'error', metric: null, days: null };
    if (!query.data || firstTracked === undefined) return { ...LOADING, days: null };
    return {
      status: 'ready',
      metric: habitStreakSpark(query.data.habits, query.data.occurrences, { period, from, to }, today, firstTracked),
      days: maxHabitCurrentStreakAsOf(query.data.habits, query.data.occurrences, periodEnd),
    };
  }, [query.data, query.error, firstTracked, period, from, to, today, periodEnd]);

  return useMemo(() => ({ completion, activeCount, streak }), [completion, activeCount, streak]);
}

export interface HabitMetricSparklines {
  completion: SparkResult & { totals: { done: number; planned: number } | null };
  bestStreak: SparkResult & { days: number | null };
  streak: SparkResult & { days: number | null };
}

const ONE_LOADING: HabitMetricSparklines = {
  completion: { ...LOADING, totals: null },
  bestStreak: { ...LOADING, days: null },
  streak: { ...LOADING, days: null },
};

/** Completions, best streak, and current streak for one habit over the selected period. */
export function useHabitMetrics(
  habit: Habit | null,
  occurrences: readonly HabitOccurrence[],
  range: PeriodRange,
  today: LocalDate,
): HabitMetricSparklines {
  const { period, from, to } = range;
  const goals = useGoalContext();
  const firstTracked = goals ? goals.profileStart : undefined;
  const periodEnd = to < today ? to : today;

  return useMemo(() => {
    if (!habit || firstTracked === undefined) return ONE_LOADING;
    const habits = [habit];
    const window = { period, from, to };
    return {
      completion: {
        status: 'ready' as const,
        metric: habitCompletionSpark(habits, occurrences, window, today, firstTracked),
        totals: habitProgressOverRange(habits, occurrences, from, to, today),
      },
      bestStreak: {
        status: 'ready' as const,
        metric: habitBestStreakSpark(habit, occurrences, window, today, firstTracked),
        days: habitBestStreakAsOf(habit, occurrences, periodEnd),
      },
      streak: {
        status: 'ready' as const,
        metric: habitCurrentStreakSpark(habit, occurrences, window, today, firstTracked),
        days: habitCurrentStreakAsOf(habit, occurrences, periodEnd),
      },
    };
  }, [habit, occurrences, firstTracked, period, from, to, today, periodEnd]);
}
