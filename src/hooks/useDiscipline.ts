import { useCallback, useMemo } from 'react';

import { getProfile, listDailyGoalVersions, listHabits, listOccurrencesBetween, listRadarSessions } from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import { computeDiscipline, type DisciplineResult, type DisciplineWindow, withTodayDone } from '../domain/discipline';
import { habitDayProgressAll, habitProgressOverRange } from '../domain/habits';
import { type MissionDay, sumMissionDays } from '../domain/quests';
import { computeRadar, type RadarInput } from '../domain/radar';
import { comparisonWindows } from '../domain/sparkline';
import { type PeriodRange, previousPeriodRange } from '../domain/stats';
import { addDays, startOfLocalDay, startOfNextLocalDay } from '../domain/time/localDate';
import type { Habit, HabitOccurrence, LocalDate } from '../domain/types';
import { useFocusTotals } from './useFocusTotals';
import { useMissionDays } from './useHome';
import { useQuery } from './useQuery';

type Window = { from: LocalDate; to: LocalDate };

async function loadContext(db: SqlDb, from: LocalDate, to: LocalDate) {
  const [daily, profile, sessions, habits, occurrences] = await Promise.all([
    listDailyGoalVersions(db),
    getProfile(db),
    listRadarSessions(db, startOfLocalDay(from), startOfNextLocalDay(to)),
    listHabits(db),
    listOccurrencesBetween(db, from, to),
  ]);
  return { daily, profileStart: profile?.startLocalDate ?? null, sessions, habits, occurrences };
}

function missionCounts(days: readonly MissionDay[], from: LocalDate, to: LocalDate) {
  const totals = sumMissionDays(days, from, to);
  return { done: totals.done, planned: totals.total };
}

/** Totals over a window: a day still in progress (today) only counts what is already done. */
function measureWindow(
  window: Window,
  today: LocalDate,
  radarBase: Omit<RadarInput, 'window'>,
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  missionDays: readonly MissionDay[],
): DisciplineWindow {
  const includesToday = window.from <= today && window.to >= today;
  const pastEnd = includesToday ? addDays(today, -1) : window.to;
  const pastHabits = habitProgressOverRange(habits, occurrences, window.from, pastEnd, today);
  const pastMissions = missionCounts(missionDays, window.from, pastEnd);
  return {
    radar: computeRadar({ ...radarBase, window }),
    habits: includesToday ? withTodayDone(pastHabits, habitDayProgressAll(habits, occurrences, today, today)) : pastHabits,
    missions: includesToday ? withTodayDone(pastMissions, missionCounts(missionDays, today, today)) : pastMissions,
  };
}

/**
 * Discipline over the selected Stats period (its elapsed days), compared with the same number of
 * days at the start of the previous period.
 */
export function useDiscipline(range: PeriodRange, today: LocalDate): DisciplineResult | null | undefined {
  const loadFrom = previousPeriodRange(range).from;
  const loadTo = range.to < today ? range.to : today;

  const byDay = useFocusTotals(loadFrom, loadTo);
  const missionDays = useMissionDays(loadFrom, loadTo, today).days;
  const fetcher = useCallback((db: SqlDb) => loadContext(db, loadFrom, loadTo), [loadFrom, loadTo]);
  const context = useQuery(['sessions', 'quests', 'goals', 'profile'], fetcher, `discipline:${loadFrom}:${loadTo}`).data;

  return useMemo(() => {
    if (!byDay || !missionDays || !context) return undefined;
    const windows = comparisonWindows(range, today, context.profileStart);
    // A period entirely in the future has nothing to measure.
    if (!windows.current) return null;
    const base = { today, sessions: context.sessions, byDay, dailyGoals: context.daily, profileStart: context.profileStart };
    const { habits, occurrences } = context;
    return computeDiscipline(
      measureWindow(windows.current, today, base, habits, occurrences, missionDays),
      windows.previous ? measureWindow(windows.previous, today, base, habits, occurrences, missionDays) : null,
    );
  }, [byDay, missionDays, context, range, today]);
}

/** Home: Discipline over the last 7 days ending today, whatever period Stats shows. */
export function useRecentDiscipline(today: LocalDate): DisciplineResult | null | undefined {
  const range = useMemo<PeriodRange>(() => ({ period: 'week', from: addDays(today, -6), to: today }), [today]);
  return useDiscipline(range, today);
}
