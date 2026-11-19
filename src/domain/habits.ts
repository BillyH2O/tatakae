import { PRODUCT } from '../config/product';
import { addDays, daysBetween, isoWeekday, weekDays, weekStart } from './time/localDate';
import type { Habit, HabitOccurrence, IsoWeekday, LocalDate } from './types';

export function maskHasWeekday(mask: number, weekday: IsoWeekday): boolean {
  return (mask & (1 << (weekday - 1))) !== 0;
}

export function maskFromWeekdays(weekdays: readonly IsoWeekday[]): number {
  return weekdays.reduce((mask, weekday) => mask | (1 << (weekday - 1)), 0);
}

export function weekdaysFromMask(mask: number): IsoWeekday[] {
  return ([1, 2, 3, 4, 5, 6, 7] as const).filter((weekday) => maskHasWeekday(mask, weekday));
}

export interface HabitSchedule {
  weekdaysMask: number;
  startLocalDate: LocalDate;
  archivedLocalDate: LocalDate | null;
  status: Habit['status'];
}

/** Local dates between `from` and `to` (inclusive) where this habit is planned. */
export function occurrenceDatesToEnsure(
  habit: HabitSchedule,
  from: LocalDate,
  to: LocalDate,
): LocalDate[] {
  if (habit.status === 'archived' && habit.archivedLocalDate && from > habit.archivedLocalDate) {
    return [];
  }
  const start = from > habit.startLocalDate ? from : habit.startLocalDate;
  const end =
    habit.archivedLocalDate && habit.archivedLocalDate < to ? habit.archivedLocalDate : to;
  if (start > end) return [];

  const dates: LocalDate[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    if (maskHasWeekday(habit.weekdaysMask, isoWeekday(day))) dates.push(day);
  }
  return dates;
}

export type HabitCalendarState = 'done' | 'missed' | 'planned' | 'rest' | 'absent';

export function habitCalendarState(
  date: LocalDate,
  habit: HabitSchedule,
  occurrence: Pick<HabitOccurrence, 'status'> | null,
  today: LocalDate,
): HabitCalendarState {
  if (date < habit.startLocalDate) return 'absent';
  if (habit.archivedLocalDate && date > habit.archivedLocalDate) return 'absent';
  if (!maskHasWeekday(habit.weekdaysMask, isoWeekday(date))) return 'rest';
  if (occurrence?.status === 'done') return 'done';
  if (date < today) return 'missed';
  return 'planned';
}

/** Done / planned habit days in the ISO week containing `today`, counting only days ≤ today. */
export function habitWeekProgress(
  habit: HabitSchedule,
  occurrences: readonly Pick<HabitOccurrence, 'localDate' | 'status'>[],
  today: LocalDate,
): { done: number; planned: number } {
  const week = weekDays(weekStart(today));
  let planned = 0;
  let done = 0;
  for (const day of week) {
    if (day > today) continue;
    const occurrence = occurrences.find((o) => o.localDate === day) ?? null;
    const state = habitCalendarState(day, habit, occurrence, today);
    if (state === 'rest' || state === 'absent') continue;
    planned += 1;
    if (state === 'done') done += 1;
  }
  return { done, planned };
}
/** Cell of a habit regularity grid. `pending` = planned today, not done yet; `upcoming` = planned later. */
export type HabitHeatState = 'done' | 'missed' | 'pending' | 'upcoming' | 'rest' | 'absent';

export interface HabitHeatCell {
  date: LocalDate;
  state: HabitHeatState;
}

/**
 * GitHub-style regularity grid of one habit: `weeks` columns of seven cells (Monday → Sunday),
 * oldest week first, the current week last. Same rules as the habit calendar.
 */
export function habitRegularityGrid(
  habit: HabitSchedule,
  occurrences: readonly Pick<HabitOccurrence, 'localDate' | 'status'>[],
  today: LocalDate,
  weeks: number,
  /** Monday of the first week; by default the grid ends with the current week. */
  firstWeek: LocalDate = addDays(weekStart(today), -(weeks - 1) * 7),
): HabitHeatCell[][] {
  const byDate = new Map(occurrences.map((occurrence) => [occurrence.localDate, occurrence]));
  const from = firstWeek;
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDays(from, week * 7 + day);
      const state = habitCalendarState(date, habit, byDate.get(date) ?? null, today);
      const heat: HabitHeatState =
        state === 'planned' ? (date === today ? 'pending' : 'upcoming') : state;
      return { date, state: heat };
    }),
  );
}

export interface HabitRegularity {
  /** Planned days up to today that are done / counted (today counts only once done). */
  done: number;
  planned: number;
  /** Whole percent of planned days done, or null before any planned day. */
  ratePercent: number | null;
  /** Consecutive planned days done, ending today (or yesterday while today is still pending). */
  currentStreak: number;
  bestStreak: number;
}

/** Totals over a regularity grid: only past days and today if done count (an unfinished today is not a miss). */
export function habitRegularity(grid: readonly (readonly HabitHeatCell[])[]): HabitRegularity {
  let done = 0;
  let planned = 0;
  let run = 0;
  let best = 0;
  for (const cell of grid.flat()) {
    if (cell.state === 'done') {
      done += 1;
      planned += 1;
      run += 1;
      best = Math.max(best, run);
    } else if (cell.state === 'missed') {
      planned += 1;
      run = 0;
    }
    // pending / upcoming / rest / absent never break or extend a streak.
  }
  return {
    done,
    planned,
    ratePercent: planned > 0 ? Math.floor((done / planned) * 100) : null,
    currentStreak: run,
    bestStreak: best,
  };
}

/** Days shown for a Stats period: a single day is shown with its whole week (one day alone says nothing). */
export function habitDisplayRange(range: { period: string; from: LocalDate; to: LocalDate }): {
  from: LocalDate;
  to: LocalDate;
} {
  if (range.period !== 'day') return { from: range.from, to: range.to };
  const from = weekStart(range.from);
  return { from, to: addDays(from, 6) };
}

/**
 * Regularity grid of one habit over `from → to`: one row per week touching the range (Monday → Sunday),
 * oldest week first. Days of those weeks outside the range are `absent` (never counted).
 */
export function habitPeriodGrid(
  habit: HabitSchedule,
  occurrences: readonly Pick<HabitOccurrence, 'localDate' | 'status'>[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
): HabitHeatCell[][] {
  const first = weekStart(from);
  const weeks = daysBetween(first, weekStart(to)) / 7 + 1;
  return habitRegularityGrid(habit, occurrences, today, weeks, first).map((week) =>
    week.map((cell) => (cell.date < from || cell.date > to ? { date: cell.date, state: 'absent' as const } : cell)),
  );
}

export interface HabitDayCount {
  date: LocalDate;
  /** Colors of the habits done that day, in the order of `grids`. */
  done: string[];
  /** Habits planned that day (done, missed, still pending or upcoming). */
  planned: number;
  future: boolean;
}

/** Per-day totals over several habit grids (same dates in each), for the stacked chart. */
export function habitDailyCounts(
  grids: readonly { color: string; grid: readonly (readonly HabitHeatCell[])[] }[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
): HabitDayCount[] {
  const days: HabitDayCount[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    days.push({ date, done: [], planned: 0, future: date > today });
  }
  const byDate = new Map(days.map((day) => [day.date, day]));
  for (const { color, grid } of grids) {
    for (const cell of grid.flat()) {
      const day = byDate.get(cell.date);
      if (!day || cell.state === 'rest' || cell.state === 'absent') continue;
      day.planned += 1;
      if (cell.state === 'done') day.done.push(color);
    }
  }
  return days;
}

export interface HabitDayTotals {
  date: LocalDate;
  done: number;
  planned: number;
}

function occurrencesForHabit(occurrences: readonly HabitOccurrence[], habitId: string): HabitOccurrence[] {
  return occurrences.filter((occurrence) => occurrence.habitId === habitId);
}

/** Planned habit slots vs done on one calendar day (all active habits). */
export function habitDayProgressAll(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  date: LocalDate,
  today: LocalDate,
): { done: number; planned: number } {
  if (date > today) return { done: 0, planned: 0 };
  let done = 0;
  let planned = 0;
  for (const habit of habits) {
    if (habit.status !== 'active') continue;
    const occurrence = occurrencesForHabit(occurrences, habit.id).find((row) => row.localDate === date) ?? null;
    const state = habitCalendarState(date, habit, occurrence, today);
    if (state === 'rest' || state === 'absent') continue;
    planned += 1;
    if (state === 'done') done += 1;
  }
  return { done, planned };
}

/** Σ done / planned over each day of `[from, to]` up to `today`. */
export function habitProgressOverRange(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
): { done: number; planned: number } {
  let done = 0;
  let planned = 0;
  const end = to < today ? to : today;
  if (from > end) return { done, planned };
  for (let date = from; date <= end; date = addDays(date, 1)) {
    const day = habitDayProgressAll(habits, occurrences, date, today);
    done += day.done;
    planned += day.planned;
  }
  return { done, planned };
}

/** One row per day for sparkline ratio (done / planned). */
export function habitDailyTotals(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
): HabitDayTotals[] {
  const rows: HabitDayTotals[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = habitDayProgressAll(habits, occurrences, date, today);
    rows.push({ date, ...day });
  }
  return rows;
}

/** Habits that are active on `date` (started, not yet archived). */
export function activeHabitCountOn(habits: readonly Habit[], date: LocalDate): number {
  return habits.filter(
    (habit) =>
      habit.status === 'active' &&
      habit.startLocalDate <= date &&
      (habit.archivedLocalDate === null || habit.archivedLocalDate >= date),
  ).length;
}

/** Regularity stats for one habit on grid cells with `date <= asOf`. */
export function habitRegularityAsOf(
  habit: Habit,
  occurrences: readonly HabitOccurrence[],
  asOf: LocalDate,
  weeks: number = PRODUCT.stats.heatmapWeeks,
): HabitRegularity {
  const own = occurrencesForHabit(occurrences, habit.id);
  const grid = habitRegularityGrid(habit, own, asOf, weeks).map((column) => column.filter((cell) => cell.date <= asOf));
  return habitRegularity(grid);
}

/** Consecutive planned days done for one habit, ending at `asOf` (a still-open `asOf` does not break it). */
export function habitCurrentStreakAsOf(
  habit: Habit,
  occurrences: readonly HabitOccurrence[],
  asOf: LocalDate,
  weeks: number = PRODUCT.stats.heatmapWeeks,
): number {
  return habitRegularityAsOf(habit, occurrences, asOf, weeks).currentStreak;
}

/** Longest run of planned days done for one habit, on cells with `date <= asOf`. */
export function habitBestStreakAsOf(
  habit: Habit,
  occurrences: readonly HabitOccurrence[],
  asOf: LocalDate,
  weeks: number = PRODUCT.stats.heatmapWeeks,
): number {
  return habitRegularityAsOf(habit, occurrences, asOf, weeks).bestStreak;
}

/** Best current streak among active habits as of `asOf`. */
export function maxHabitCurrentStreakAsOf(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  asOf: LocalDate,
  weeks: number = PRODUCT.stats.heatmapWeeks,
): number {
  let max = 0;
  for (const habit of habits) {
    if (habit.status !== 'active') continue;
    max = Math.max(max, habitRegularityAsOf(habit, occurrences, asOf, weeks).currentStreak);
  }
  return max;
}
