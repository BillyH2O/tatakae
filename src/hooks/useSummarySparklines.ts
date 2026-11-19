import { useMemo } from 'react';

import { type MissionTotals, sumMissionDays } from '../domain/quests';
import { focusSpark, type MetricSpark, questSpark, sparkDataSpan } from '../domain/sparkline';
import type { PeriodRange } from '../domain/stats';
import type { LocalDate } from '../domain/types';
import { useFocusTotalsState } from './useFocusTotals';
import { useMissionDays } from './useHome';
import { useGoalContext } from './useStats';

export interface SparkResult {
  status: 'loading' | 'error' | 'ready';
  metric: MetricSpark | null;
}

export interface SummarySparklines {
  focus: SparkResult;
  missions: SparkResult & { totals: MissionTotals | null };
}

const LOADING: SparkResult = { status: 'loading', metric: null };

/**
 * Curves and trends of the Summary cards for the selected period. Everything is derived from one
 * focus read and one quest read that also cover the previous equivalent period, and memoized so a
 * list of cards re-renders only when the period or the data changes.
 */
export function useSummarySparklines(range: PeriodRange, today: LocalDate): SummarySparklines {
  const { period, from, to } = range;
  const span = useMemo(() => sparkDataSpan({ period, from, to }), [period, from, to]);
  const goals = useGoalContext();
  const focusState = useFocusTotalsState(span.from, span.to);
  const quests = useMissionDays(span.from, span.to, today);
  const firstTracked = goals ? goals.profileStart : undefined;

  const focus = useMemo<SparkResult>(() => {
    if (focusState.error) return { status: 'error', metric: null };
    if (!focusState.data || firstTracked === undefined) return LOADING;
    return { status: 'ready', metric: focusSpark(focusState.data, { period, from, to }, today, firstTracked) };
  }, [focusState.data, focusState.error, firstTracked, period, from, to, today]);

  const missions = useMemo<SummarySparklines['missions']>(() => {
    if (quests.error) return { status: 'error', metric: null, totals: null };
    if (!quests.days || firstTracked === undefined) return { ...LOADING, totals: null };
    return {
      status: 'ready',
      metric: questSpark(quests.days, { period, from, to }, today, firstTracked),
      totals: sumMissionDays(quests.days, from, to),
    };
  }, [quests.days, quests.error, firstTracked, period, from, to, today]);

  return useMemo(() => ({ focus, missions }), [focus, missions]);
}
