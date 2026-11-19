import { useCallback, useMemo } from 'react';

import { APP_STATE_KEYS, type PriorityMission } from '../config/appStateKeys';
import {
  getProfile,
  listCategories,
  listDailyGoalVersions,
  listFocusByCategory,
  listHabits,
  listOccurrencesBetween,
  listRadarSessions,
  listTasks,
} from '../db/repositories';
import { appStateRepo } from '../db/repositories/keyValue';
import type { SqlDb } from '../db/SqlDb';
import { maxHabitCurrentStreakAsOf } from '../domain/habits';
import { resolveDayGoal } from '../domain/goals';
import { computeRadar, radarWindowStart, type RadarAxisResult } from '../domain/radar';
import { type DayCellState, dayCellState } from '../domain/scores';
import { addDays, startOfLocalDay, startOfNextLocalDay, weekStart } from '../domain/time/localDate';
import { PRODUCT } from '../config/product';
import {
  dailyQuestProgress,
  missionDailyProgress,
  questsForDate,
  type DailyQuestProgress,
  type MissionDay,
  type QuestRow,
} from '../domain/quests';
import { histogramBars, type HistogramBar } from '../domain/stats';
import { type CategoryBar, categoryBars, focusPeriodChangePercent, liveFocusOnDate, sumFocusRange } from '../domain/totals';
import type { LocalDate } from '../domain/types';
import { loadQuestContext } from '../services/questService';
import { useActiveSession } from './useActiveSession';
import { useFocusTotals } from './useFocusTotals';
import { useNow } from './useNow';
import { useQuery } from './useQuery';

const LIVE_TICK_MS = 1000;

async function loadGoalContext(db: SqlDb) {
  const [daily, profile] = await Promise.all([listDailyGoalVersions(db), getProfile(db)]);
  return { daily, profileStart: profile?.startLocalDate ?? null };
}

export interface DayCellData {
  date: LocalDate;
  state: DayCellState;
}

/** One cell per day of the inclusive range `[from, to]`. */
export function useDayCells(from: LocalDate, to: LocalDate, today: LocalDate): DayCellData[] | undefined {
  const byDay = useFocusTotals(from, to);
  const goals = useQuery(['goals', 'profile'], loadGoalContext).data;

  return useMemo(() => {
    if (!byDay || !goals) return undefined;
    const cells: DayCellData[] = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      const goal = goals.profileStart
        ? resolveDayGoal(date, goals.daily, goals.profileStart)
        : ({ kind: 'none' } as const);
      cells.push({ date, state: dayCellState(date, today, goal, byDay.get(date) ?? 0) });
    }
    return cells;
  }, [byDay, goals, from, to, today]);
}

/**
 * "Focus form": the four radar axes over the 14 days ending today (Home), or over `window` (Stats,
 * the selected period). Days after today are never measured.
 */
export function useRadar(today: LocalDate, window?: { from: LocalDate; to: LocalDate }): RadarAxisResult[] | undefined {
  const from = window?.from ?? radarWindowStart(today);
  const windowTo = window?.to ?? today;
  const end = windowTo < today ? windowTo : today;
  const loadTo = end < from ? from : end;
  const byDay = useFocusTotals(from, loadTo);
  const goals = useQuery(['goals', 'profile'], loadGoalContext).data;
  const sessionsFetcher = useCallback(
    (db: SqlDb) => listRadarSessions(db, startOfLocalDay(from), startOfNextLocalDay(loadTo)),
    [from, loadTo],
  );
  const sessions = useQuery(['sessions'], sessionsFetcher).data;

  return useMemo(() => {
    if (!byDay || !goals || !sessions) return undefined;
    return computeRadar({
      today,
      sessions,
      byDay,
      dailyGoals: goals.daily,
      profileStart: goals.profileStart,
      window: { from, to: windowTo },
    });
  }, [byDay, goals, sessions, today, from, windowTo]);
}

async function loadHomeStreakContext(db: SqlDb, from: LocalDate, to: LocalDate) {
  const [habits, occurrences] = await Promise.all([listHabits(db), listOccurrencesBetween(db, from, to)]);
  return { habits, occurrences };
}

/** Longest current habit streak among active habits as of `today`. */
export function useHomeStreak(today: LocalDate): number | undefined {
  const weeks = PRODUCT.stats.heatmapWeeks;
  const from = useMemo(() => addDays(weekStart(today), -(weeks - 1) * 7), [today, weeks]);
  const fetcher = useCallback((db: SqlDb) => loadHomeStreakContext(db, from, today), [from, today]);
  const data = useQuery(['quests'], fetcher).data;

  return useMemo(
    () => (data ? maxHabitCurrentStreakAsOf(data.habits, data.occurrences, today) : undefined),
    [data, today],
  );
}

const loadAllCategories = (db: SqlDb) => listCategories(db, { includeArchived: true });

/** Focus per category for `date`: finalized sessions plus the live session when it falls on that day. */
export function useCategoryBars(date: LocalDate): CategoryBar[] | undefined {
  const fetcher = useCallback((db: SqlDb) => listFocusByCategory(db, date), [date]);
  const rows = useQuery(['sessions'], fetcher).data;
  const categories = useQuery(['categories'], loadAllCategories, 'categories:withArchived').data;
  const active = useActiveSession().data;
  const now = useNow(LIVE_TICK_MS, Boolean(active));

  return useMemo(() => {
    if (!rows || !categories || active === undefined) return undefined;
    const live = active
      ? liveFocusOnDate({ session: active.session, pauses: active.pauses, now }, date)
      : 0;
    const all = live > 0 ? [...rows, { categoryId: active?.session.categoryId ?? null, focusedSec: live }] : rows;
    return categoryBars(all, categories);
  }, [rows, categories, active, now, date]);
}

/** Habits and task quests for `date`, compared with the real `today` (overdue only counts on today). */
export function useQuestProgress(date: LocalDate, today: LocalDate): DailyQuestProgress | undefined {
  const questFetcher = useCallback((db: SqlDb) => loadQuestContext(db, date), [date]);
  const questData = useQuery(['quests'], questFetcher, `questContext:${date}`).data;

  return useMemo(() => {
    if (!questData) return undefined;
    const quests = questsForDate(
      date,
      today,
      questData.tasks,
      questData.habits,
      questData.occurrences,
      questData.mission,
      PRODUCT.quests,
    );
    return dailyQuestProgress(quests);
  }, [questData, date, today]);
}

/** Next open quest for `today`: the priority mission first, then tasks, then habits. */
export function useNextQuest(today: LocalDate): QuestRow | null | undefined {
  const questFetcher = useCallback((db: SqlDb) => loadQuestContext(db, today), [today]);
  const questData = useQuery(['quests'], questFetcher, `questContext:${today}`).data;

  return useMemo(() => {
    if (!questData) return undefined;
    const quests = questsForDate(
      today,
      today,
      questData.tasks,
      questData.habits,
      questData.occurrences,
      questData.mission,
      PRODUCT.quests,
    );
    // Home suggests a habit only: to-dos stay on their own list.
    return quests.active.find((row) => row.kind === 'habit') ?? null;
  }, [questData, today]);
}

async function loadMissionRangeContext(db: SqlDb, from: LocalDate, to: LocalDate) {
  const [tasks, habits, occurrences, mission] = await Promise.all([
    listTasks(db),
    listHabits(db, { includeArchived: true }),
    listOccurrencesBetween(db, from, to),
    appStateRepo.get<PriorityMission>(db, APP_STATE_KEYS.priorityMission),
  ]);
  return { tasks, habits, occurrences, mission };
}

/** Missions (task quests) done vs due for each day in `[from, to]`, plus the read error. */
export function useMissionDays(
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
): { days: MissionDay[] | undefined; error: Error | null } {
  const questFetcher = useCallback((db: SqlDb) => loadMissionRangeContext(db, from, to), [from, to]);
  const { data, error } = useQuery(['quests'], questFetcher);

  const days = useMemo(() => {
    if (!data) return undefined;
    return missionDailyProgress(from, to, today, data.tasks, data.habits, data.occurrences, data.mission, PRODUCT.quests);
  }, [data, from, to, today]);
  return { days, error };
}

export interface HomeFocusWeek {
  bars: HistogramBar[];
  changePercent: number | null;
}

/** Last seven days of focus plus change vs the seven days before that. */
export function useLast7DayFocus(today: LocalDate): HomeFocusWeek | undefined {
  const from = addDays(today, -6);
  const priorFrom = addDays(today, -13);
  const priorTo = addDays(today, -7);
  const byDay = useFocusTotals(priorFrom, today);
  const goals = useQuery(['goals', 'profile'], loadGoalContext).data;

  return useMemo(() => {
    if (!byDay || !goals) return undefined;
    const goalCtx = {
      profileStart: goals.profileStart,
      dailyGoals: goals.daily,
      weeklyGoals: [],
    };
    const bars = histogramBars({ period: 'week', from, to: today }, today, byDay, goalCtx);
    const changePercent = focusPeriodChangePercent(
      sumFocusRange(byDay, from, today),
      sumFocusRange(byDay, priorFrom, priorTo),
    );
    return { bars, changePercent };
  }, [byDay, goals, today, from, priorFrom, priorTo]);
}
