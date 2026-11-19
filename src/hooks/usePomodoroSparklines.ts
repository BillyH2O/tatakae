import { useCallback, useMemo } from 'react';

import { listCountedSessionsStartedBetween } from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import {
  focusSpark,
  sessionAvgSpark,
  sessionCountSpark,
  sparkDataSpan,
  type MetricSpark,
} from '../domain/sparkline';
import type { PeriodRange, StatsScope } from '../domain/stats';
import { startOfLocalDay, startOfNextLocalDay } from '../domain/time/localDate';
import type { LocalDate } from '../domain/types';
import { useFocusTotalsState } from './useFocusTotals';
import { useGoalContext } from './useStats';
import { useQuery } from './useQuery';

export interface SparkResult {
  status: 'loading' | 'error' | 'ready';
  metric: MetricSpark | null;
}

export interface PomodoroSparklines {
  focus: SparkResult;
  sessions: SparkResult;
  average: SparkResult;
}

const LOADING: SparkResult = { status: 'loading', metric: null };

/** Sparklines for the three Pomodoro KPI cards (focus, session count, mean duration). */
export function usePomodoroSparklines(range: PeriodRange, today: LocalDate, scope: StatsScope = 'all'): PomodoroSparklines {
  const { period, from, to } = range;
  const span = useMemo(() => sparkDataSpan({ period, from, to }), [period, from, to]);
  const goals = useGoalContext();
  const focusState = useFocusTotalsState(span.from, span.to, scope);

  const sessionsFetcher = useCallback(
    (db: SqlDb) =>
      listCountedSessionsStartedBetween(db, startOfLocalDay(span.from), startOfNextLocalDay(span.to), scope),
    [span.from, span.to, scope],
  );
  const sessionsQuery = useQuery(['sessions'], sessionsFetcher);
  const firstTracked = goals ? goals.profileStart : undefined;

  const focus = useMemo<SparkResult>(() => {
    if (focusState.error) return { status: 'error', metric: null };
    if (!focusState.data || firstTracked === undefined) return LOADING;
    return { status: 'ready', metric: focusSpark(focusState.data, { period, from, to }, today, firstTracked) };
  }, [focusState.data, focusState.error, firstTracked, period, from, to, today]);

  const sessions = useMemo<SparkResult>(() => {
    if (sessionsQuery.error) return { status: 'error', metric: null };
    if (!sessionsQuery.data || firstTracked === undefined) return LOADING;
    return {
      status: 'ready',
      metric: sessionCountSpark(sessionsQuery.data, { period, from, to }, today, firstTracked),
    };
  }, [sessionsQuery.data, sessionsQuery.error, firstTracked, period, from, to, today]);

  const average = useMemo<SparkResult>(() => {
    if (sessionsQuery.error) return { status: 'error', metric: null };
    if (!sessionsQuery.data || firstTracked === undefined) return LOADING;
    return {
      status: 'ready',
      metric: sessionAvgSpark(sessionsQuery.data, { period, from, to }, today, firstTracked),
    };
  }, [sessionsQuery.data, sessionsQuery.error, firstTracked, period, from, to, today]);

  return useMemo(() => ({ focus, sessions, average }), [focus, sessions, average]);
}
