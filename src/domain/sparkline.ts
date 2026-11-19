import { PRODUCT } from '../config/product';
import {
  activeHabitCountOn,
  habitBestStreakAsOf,
  habitCurrentStreakAsOf,
  habitDailyTotals,
  habitProgressOverRange,
  maxHabitCurrentStreakAsOf,
} from './habits';
import { isJournalDayComplete, journalCompletion } from './journal';
import type { MissionDay } from './quests';
import { type CountedSession, type PeriodRange, previousPeriodRange } from './stats';
import { addDays, daysBetween, firstDayOfMonth, lastDayOfMonth, toLocalDate, weekStart } from './time/localDate';
import type { FocusByDay } from './totals';
import type { Habit, HabitOccurrence, JournalDraft, LocalDate } from './types';

/** Granularity of one point of a sparkline. */
export type SparkInterval = 'day' | 'week' | 'month';

/** `sum`: a point is Σ amount (focus time). `ratio`: a point is Σ amount / Σ of (completion rate). */
export type SparkAggregation = 'sum' | 'ratio';

/** Which direction is an improvement for a metric. */
export type Polarity = 'higherIsBetter' | 'lowerIsBetter';

/** Performance versus the previous equivalent period. `unknown` = nothing valid to compare with. */
export type Trend = 'improving' | 'declining' | 'stable' | 'unknown';

/** One measured day. `amount` null = not recorded (future day, before the first day of use). */
export interface DaySample {
  date: LocalDate;
  amount: number | null;
  /** Denominator for ratio metrics (quests due that day). */
  of?: number;
}

export interface SeriesPoint {
  start: LocalDate;
  end: LocalDate;
  /** Null when no day of the interval was recorded, or a ratio had nothing due. */
  value: number | null;
  /** Every calendar day of the interval was recorded. */
  complete: boolean;
}

/** Calendar bounds of the day, ISO week (Mon → Sun) or month containing `date`. */
export function intervalBounds(date: LocalDate, interval: SparkInterval): { start: LocalDate; end: LocalDate } {
  if (interval === 'day') return { start: date, end: date };
  if (interval === 'week') {
    const start = weekStart(date);
    return { start, end: addDays(start, 6) };
  }
  return { start: firstDayOfMonth(date), end: lastDayOfMonth(date) };
}

/**
 * Groups consecutive day samples by calendar interval. Intervals cut by the range edges are marked
 * incomplete; days that were not recorded never count as zero.
 */
export function aggregateSamples(
  samples: readonly DaySample[],
  interval: SparkInterval,
  mode: SparkAggregation = 'sum',
): SeriesPoint[] {
  const groups = new Map<LocalDate, DaySample[]>();
  for (const sample of samples) {
    const { start } = intervalBounds(sample.date, interval);
    const group = groups.get(start);
    if (group) group.push(sample);
    else groups.set(start, [sample]);
  }

  const points: SeriesPoint[] = [];
  for (const [start, group] of groups) {
    const { end } = intervalBounds(start, interval);
    const recorded = group.filter((sample) => sample.amount !== null);
    const amount = recorded.reduce((sum, sample) => sum + (sample.amount ?? 0), 0);
    const of = recorded.reduce((sum, sample) => sum + (sample.of ?? 0), 0);
    let value: number | null = null;
    if (recorded.length > 0) value = mode === 'sum' ? amount : of > 0 ? amount / of : null;
    points.push({ start, end, value, complete: recorded.length === daysBetween(start, end) + 1 });
  }
  return points;
}

function isRecorded(date: LocalDate, today: LocalDate, firstTracked: LocalDate | null): boolean {
  return date <= today && (firstTracked === null || date >= firstTracked);
}

/** Focus seconds per day of `[from, to]`: a quiet day is a real 0, a future or pre-use day is not recorded. */
export function focusSamples(
  byDay: FocusByDay,
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    samples.push({ date, amount: isRecorded(date, today, firstTracked) ? (byDay.get(date) ?? 0) : null });
  }
  return samples;
}

/** Missions done (amount) out of due (of) per day; days without data are not recorded. */
export function questSamples(
  days: readonly MissionDay[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = byDate.get(date);
    samples.push(
      day && isRecorded(date, today, firstTracked)
        ? { date, amount: day.done, of: day.total }
        : { date, amount: null },
    );
  }
  return samples;
}

/** Days drawn by the curve: the period itself, or the trailing days when the period is one day. */
export function sparkWindow(
  range: PeriodRange,
  dayWindowDays: number = PRODUCT.stats.sparkline.dayWindowDays,
): { from: LocalDate; to: LocalDate } {
  if (range.period === 'day') return { from: addDays(range.to, -(Math.max(1, dayWindowDays) - 1)), to: range.to };
  return { from: range.from, to: range.to };
}

export interface ComparisonWindows {
  /** Elapsed part of the period (never the future); null when the period has not started. */
  current: { from: LocalDate; to: LocalDate } | null;
  /** Same number of days at the start of the previous period; null without a valid previous period. */
  previous: { from: LocalDate; to: LocalDate } | null;
}

/**
 * Fair comparison of an incomplete period: the days elapsed so far against the same number of days
 * at the start of the previous period. The previous period is invalid when it starts before the
 * first day of use (it was not fully recorded).
 */
export function comparisonWindows(
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
): ComparisonWindows {
  if (range.from > today) return { current: null, previous: null };
  const elapsed = daysBetween(range.from, range.to < today ? range.to : today) + 1;
  const prevRange = previousPeriodRange(range);
  const days = Math.min(elapsed, daysBetween(prevRange.from, prevRange.to) + 1);
  const current = { from: range.from, to: addDays(range.from, days - 1) };
  const previousValid = firstTracked === null || prevRange.from >= firstTracked;
  const previous = previousValid ? { from: prevRange.from, to: addDays(prevRange.from, days - 1) } : null;
  return { current, previous };
}

/** Everything the data layer must load to draw and compare a range. */
export function sparkDataSpan(range: PeriodRange): { from: LocalDate; to: LocalDate } {
  const window = sparkWindow(range);
  const prev = previousPeriodRange(range);
  return {
    from: prev.from < window.from ? prev.from : window.from,
    to: range.to > window.to ? range.to : window.to,
  };
}

/** Signed relative change in %, unrounded. Null when the previous value gives no baseline. */
export function relativeChangePercent(current: number, previous: number): number | null {
  if (previous <= 0) return current <= 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

/** Maps a signed change (relative % or points) to a performance trend. */
export function resolveTrend(
  delta: number | null,
  polarity: Polarity,
  stableBand: number = PRODUCT.stats.sparkline.stableBandPercent,
): Trend {
  if (delta === null) return 'unknown';
  if (Math.abs(delta) < stableBand) return 'stable';
  return delta > 0 === (polarity === 'higherIsBetter') ? 'improving' : 'declining';
}

export interface MetricSpark {
  /** One entry per interval; null = not recorded (future, before first use, nothing due). */
  values: (number | null)[];
  trend: Trend;
  /** Signed change vs the previous equivalent period; null without a baseline. */
  changePercent: number | null;
  /** Some interval is incomplete (period in progress or partly recorded). */
  partial: boolean;
  /** At least one measurement exists. */
  hasData: boolean;
}

function summarize(
  points: readonly SeriesPoint[],
  changePercent: number | null,
  polarity: Polarity,
): MetricSpark {
  const values = points.map((point) => point.value);
  return {
    values,
    trend: resolveTrend(changePercent, polarity),
    changePercent,
    partial: points.some((point) => !point.complete),
    hasData: values.some((value) => value !== null),
  };
}

/** Focus-time curve of `range` plus its performance versus the previous equivalent period. */
export function focusSpark(
  byDay: FocusByDay,
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
  polarity: Polarity = 'higherIsBetter',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(focusSamples(byDay, window.from, window.to, today, firstTracked), interval, 'sum');

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    const sum = (from: LocalDate, to: LocalDate) =>
      focusSamples(byDay, from, to, today, firstTracked).reduce((total, sample) => total + (sample.amount ?? 0), 0);
    changePercent = relativeChangePercent(
      sum(windows.current.from, windows.current.to),
      sum(windows.previous.from, windows.previous.to),
    );
  }
  return summarize(points, changePercent, polarity);
}

/** One sample per day that could be written: 1 for a complete entry, 0 otherwise. */
export function journalSamples(
  days: readonly (JournalDraft & { localDate: LocalDate })[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const complete = new Set(days.filter(isJournalDayComplete).map((day) => day.localDate));
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    samples.push(
      isRecorded(date, today, firstTracked)
        ? { date, amount: complete.has(date) ? 1 : 0, of: 1 }
        : { date, amount: null },
    );
  }
  return samples;
}

/**
 * Journal completion rate per interval (like a daily habit), plus the change of that rate, in
 * percentage points, versus the previous equivalent period.
 */
export function journalCompletionSpark(
  days: readonly (JournalDraft & { localDate: LocalDate })[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(journalSamples(days, window.from, window.to, today, firstTracked), interval, 'ratio');

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    const rate = (from: LocalDate, to: LocalDate) => {
      const { done, planned } = journalCompletion(days, from, to, today, firstTracked);
      return planned > 0 ? done / planned : null;
    };
    const current = rate(windows.current.from, windows.current.to);
    const previous = rate(windows.previous.from, windows.previous.to);
    if (current !== null && previous !== null) changePercent = (current - previous) * 100;
  }
  return summarize(points, changePercent, 'higherIsBetter');
}

/** Completion rate (done / due) over recorded days of a window, null when nothing was due. */
function completionRate(
  days: readonly MissionDay[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): number | null {
  let done = 0;
  let total = 0;
  for (const sample of questSamples(days, from, to, today, firstTracked)) {
    done += sample.amount ?? 0;
    total += sample.of ?? 0;
  }
  return total > 0 ? done / total : null;
}

/**
 * Quest completion-rate curve plus the change of that rate, in percentage points, versus the
 * previous equivalent period. Null when either period had nothing due.
 */
export function questSpark(
  days: readonly MissionDay[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(
    questSamples(days, window.from, window.to, today, firstTracked),
    interval,
    'ratio',
  );

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    const current = completionRate(days, windows.current.from, windows.current.to, today, firstTracked);
    const previous = completionRate(days, windows.previous.from, windows.previous.to, today, firstTracked);
    if (current !== null && previous !== null) changePercent = (current - previous) * 100;
  }
  return summarize(points, changePercent, 'higherIsBetter');
}

function sessionsOnDay(sessions: readonly CountedSession[], date: LocalDate): readonly CountedSession[] {
  return sessions.filter((session) => toLocalDate(session.startedAt) === date);
}

/** Finalized sessions started on each day of `[from, to]`; quiet days are 0. */
export function sessionCountSamples(
  sessions: readonly CountedSession[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    samples.push({
      date,
      amount: isRecorded(date, today, firstTracked) ? sessionsOnDay(sessions, date).length : null,
    });
  }
  return samples;
}

/** Mean session length per day; days without a session are gaps (null), not zero. */
export function sessionAvgSamples(
  sessions: readonly CountedSession[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (!isRecorded(date, today, firstTracked)) {
      samples.push({ date, amount: null });
      continue;
    }
    const daySessions = sessionsOnDay(sessions, date);
    if (daySessions.length === 0) {
      samples.push({ date, amount: null });
      continue;
    }
    const focusedSec = daySessions.reduce((sum, session) => sum + session.focusedSec, 0);
    samples.push({ date, amount: focusedSec, of: daySessions.length });
  }
  return samples;
}

function sessionCountInWindow(
  sessions: readonly CountedSession[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): number {
  return sessionCountSamples(sessions, from, to, today, firstTracked).reduce(
    (total, sample) => total + (sample.amount ?? 0),
    0,
  );
}

function sessionAvgInWindow(
  sessions: readonly CountedSession[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): number | null {
  let focusedSec = 0;
  let count = 0;
  for (const session of sessions) {
    const date = toLocalDate(session.startedAt);
    if (date < from || date > to || !isRecorded(date, today, firstTracked)) continue;
    focusedSec += session.focusedSec;
    count += 1;
  }
  return count > 0 ? focusedSec / count : null;
}

/** Sessions started per day in the spark window, compared with the previous equivalent period. */
export function sessionCountSpark(
  sessions: readonly CountedSession[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(
    sessionCountSamples(sessions, window.from, window.to, today, firstTracked),
    interval,
    'sum',
  );

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    changePercent = relativeChangePercent(
      sessionCountInWindow(sessions, windows.current.from, windows.current.to, today, firstTracked),
      sessionCountInWindow(sessions, windows.previous.from, windows.previous.to, today, firstTracked),
    );
  }
  return summarize(points, changePercent, 'higherIsBetter');
}

/** Mean session length per day (ratio aggregation), compared with the previous equivalent period. */
export function sessionAvgSpark(
  sessions: readonly CountedSession[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(
    sessionAvgSamples(sessions, window.from, window.to, today, firstTracked),
    interval,
    'ratio',
  );

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    const current = sessionAvgInWindow(sessions, windows.current.from, windows.current.to, today, firstTracked);
    const previous = sessionAvgInWindow(sessions, windows.previous.from, windows.previous.to, today, firstTracked);
    if (current !== null && previous !== null) changePercent = relativeChangePercent(current, previous);
  }
  return summarize(points, changePercent, 'higherIsBetter');
}

function habitCompletionSamples(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  return habitDailyTotals(habits, occurrences, from, to, today).map((row) => {
    if (!isRecorded(row.date, today, firstTracked)) return { date: row.date, amount: null };
    if (row.planned === 0) return { date: row.date, amount: null };
    return { date: row.date, amount: row.done, of: row.planned };
  });
}

function habitCompletionRate(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
): number | null {
  const { done, planned } = habitProgressOverRange(habits, occurrences, from, to, today);
  return planned > 0 ? done / planned : null;
}

/** All habits: daily completion rate in the spark window vs the previous equivalent period. */
export function habitCompletionSpark(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(
    habitCompletionSamples(habits, occurrences, window.from, window.to, today, firstTracked),
    interval,
    'ratio',
  );

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    const current = habitCompletionRate(habits, occurrences, windows.current.from, windows.current.to, today);
    const previous = habitCompletionRate(habits, occurrences, windows.previous.from, windows.previous.to, today);
    if (current !== null && previous !== null) changePercent = (current - previous) * 100;
  }
  return summarize(points, changePercent, 'higherIsBetter');
}

function habitActiveCountSamples(
  habits: readonly Habit[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    samples.push({
      date,
      amount: isRecorded(date, today, firstTracked) ? activeHabitCountOn(habits, date) : null,
    });
  }
  return samples;
}

/** Active habits on each day; trend compares the count at the end of each elapsed period. */
export function habitActiveCountSpark(
  habits: readonly Habit[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(
    habitActiveCountSamples(habits, window.from, window.to, today, firstTracked),
    interval,
    'sum',
  );

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    changePercent = relativeChangePercent(
      activeHabitCountOn(habits, windows.current.to),
      activeHabitCountOn(habits, windows.previous.to),
    );
  }
  return summarize(points, changePercent, 'higherIsBetter');
}

function habitStreakSamples(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    samples.push({
      date,
      amount: isRecorded(date, today, firstTracked)
        ? maxHabitCurrentStreakAsOf(habits, occurrences, date)
        : null,
    });
  }
  return samples;
}

function habitBestStreakSamples(
  habit: Habit,
  occurrences: readonly HabitOccurrence[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    samples.push({
      date,
      amount: isRecorded(date, today, firstTracked) ? habitBestStreakAsOf(habit, occurrences, date) : null,
    });
  }
  return samples;
}

function habitCurrentStreakSamples(
  habit: Habit,
  occurrences: readonly HabitOccurrence[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): DaySample[] {
  const samples: DaySample[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    samples.push({
      date,
      amount: isRecorded(date, today, firstTracked) ? habitCurrentStreakAsOf(habit, occurrences, date) : null,
    });
  }
  return samples;
}

/** One habit's current streak on each day, compared at each period end. */
export function habitCurrentStreakSpark(
  habit: Habit,
  occurrences: readonly HabitOccurrence[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(
    habitCurrentStreakSamples(habit, occurrences, window.from, window.to, today, firstTracked),
    interval,
    'sum',
  );

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    changePercent = relativeChangePercent(
      habitCurrentStreakAsOf(habit, occurrences, windows.current.to),
      habitCurrentStreakAsOf(habit, occurrences, windows.previous.to),
    );
  }
  return summarize(points, changePercent, 'higherIsBetter');
}

/** One habit's best streak; the curve is that best streak on each day, compared at each period end. */
export function habitBestStreakSpark(
  habit: Habit,
  occurrences: readonly HabitOccurrence[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(
    habitBestStreakSamples(habit, occurrences, window.from, window.to, today, firstTracked),
    interval,
    'sum',
  );

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    changePercent = relativeChangePercent(
      habitBestStreakAsOf(habit, occurrences, windows.current.to),
      habitBestStreakAsOf(habit, occurrences, windows.previous.to),
    );
  }
  return summarize(points, changePercent, 'higherIsBetter');
}

/** Longest current streak among active habits; trend compares the streak at each period end. */
export function habitStreakSpark(
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  range: PeriodRange,
  today: LocalDate,
  firstTracked: LocalDate | null,
  interval: SparkInterval = 'day',
): MetricSpark {
  const window = sparkWindow(range);
  const points = aggregateSamples(
    habitStreakSamples(habits, occurrences, window.from, window.to, today, firstTracked),
    interval,
    'sum',
  );

  const windows = comparisonWindows(range, today, firstTracked);
  let changePercent: number | null = null;
  if (windows.current && windows.previous) {
    changePercent = relativeChangePercent(
      maxHabitCurrentStreakAsOf(habits, occurrences, windows.current.to),
      maxHabitCurrentStreakAsOf(habits, occurrences, windows.previous.to),
    );
  }
  return summarize(points, changePercent, 'higherIsBetter');
}
