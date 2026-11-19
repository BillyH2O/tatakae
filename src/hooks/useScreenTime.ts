import { useCallback, useMemo } from 'react';

import type { SqlDb } from '../db/SqlDb';
import {
  appShares,
  categoryShares,
  measuredDayCount,
  type ScreenTimeApp,
  type ScreenTimeCategory,
  type ScreenTimeShare,
  screenSecondsByDay,
  secondsBetween,
} from '../domain/screenTime';
import { focusSpark, type MetricSpark, sparkDataSpan } from '../domain/sparkline';
import { type GoalContext, type HistogramBar, histogramBars, type PeriodRange } from '../domain/stats';
import type { LocalDate } from '../domain/types';
import { en, formatDuration } from '../i18n/en';
import { getScreenTimeSource, loadScreenTimeData, type ScreenTimeSource } from '../services/screenTimeService';
import { useQuery } from './useQuery';
import { useToday } from './useToday';

/** Screen time has no goal: bars show the raw volume. */
const NO_GOALS: GoalContext = { profileStart: null, dailyGoals: [], weeklyGoals: [] };

const loadSource = (_db: SqlDb) => getScreenTimeSource();

/** How this device provides screen time (re-read when the app returns, permissions may have changed). */
export function useScreenTimeSource(): ScreenTimeSource | undefined {
  return useQuery(['screenTime', 'blocker'], loadSource).data;
}

export interface ScreenTimeAppShare extends ScreenTimeShare<string> {
  app: ScreenTimeApp | null;
}

export interface ScreenTimePeriodStats {
  /** Measured time in the period (selected category only, when one is picked). */
  totalSec: number;
  /** Per measured day of the period; null when no day of it is measured. */
  averageSec: number | null;
  /** Daily curve and change versus the previous equivalent period (less is better). */
  spark: MetricSpark | null;
  bars: HistogramBar[];
  /** Every category of the period, biggest first (never filtered: it is the category picker). */
  categories: ScreenTimeShare<ScreenTimeCategory>[];
  /** Apps of the period (selected category only), biggest first. */
  apps: ScreenTimeAppShare[];
  /** Nothing was ever measured on this device. */
  empty: boolean;
}

/** Measured screen time (Android) for one Statistics period, optionally for one category. */
export function useScreenTimeStats(
  range: PeriodRange,
  today: LocalDate,
  category: ScreenTimeCategory | null,
): ScreenTimePeriodStats | undefined {
  const { period, from, to } = range;
  const span = useMemo(() => sparkDataSpan({ period, from, to }), [period, from, to]);
  const fetcher = useCallback((db: SqlDb) => loadScreenTimeData(db, span.from, span.to), [span.from, span.to]);
  const data = useQuery(['screenTime'], fetcher).data;

  return useMemo(() => {
    if (!data) return undefined;
    const { rows, apps, firstDay } = data;
    const current = { period, from, to };
    const byDay = screenSecondsByDay(rows, apps, category);
    const totalSec = secondsBetween(byDay, from, to);
    const days = measuredDayCount(from, to, today, firstDay);
    const index = new Map(apps.map((app) => [app.packageName, app]));
    return {
      totalSec,
      averageSec: days > 0 ? Math.round(totalSec / days) : null,
      spark: firstDay === null ? null : focusSpark(byDay, current, today, firstDay, 'day', 'lowerIsBetter'),
      bars: histogramBars(current, today, byDay, NO_GOALS),
      categories: categoryShares(rows, apps, from, to),
      apps: appShares(rows, apps, from, to, category).map((share) => ({ ...share, app: index.get(share.key) ?? null })),
      empty: firstDay === null,
    };
  }, [data, category, period, from, to, today]);
}

export interface ScreenTimeTodayView {
  value: string;
  a11y: string;
  /** Seconds measured today; null where it is not measured (or still loading). */
  sec: number | null;
}

/** Today's screen time for the header and Home ("—" where it cannot be measured, never estimated). */
export function useScreenTimeToday(): ScreenTimeTodayView {
  const today = useToday();
  const source = useScreenTimeSource();
  const fetcher = useCallback((db: SqlDb) => loadScreenTimeData(db, today, today), [today]);
  const data = useQuery(['screenTime'], fetcher).data;

  if (source?.kind !== 'measured') {
    return {
      value: en.home.screenTime.unavailable,
      a11y: source?.kind === 'needsPermission' ? en.home.screenTime.a11yPermission : en.home.screenTime.a11y,
      sec: null,
    };
  }
  if (!data) return { value: '…', a11y: en.home.screenTime.label, sec: null };
  const sec = secondsBetween(screenSecondsByDay(data.rows, data.apps), today, today);
  const value = formatDuration(sec);
  return { value, a11y: en.home.screenTime.a11yToday(value), sec };
}
