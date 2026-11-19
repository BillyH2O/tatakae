import {
  habitBestStreakAsOf,
  habitCurrentStreakAsOf,
  habitDailyCounts,
  habitDayProgressAll,
  habitDisplayRange,
  habitPeriodGrid,
  habitProgressOverRange,
  maxHabitCurrentStreakAsOf,
  habitRegularity,
  habitRegularityGrid,
  maskFromWeekdays,
} from '../habits';
import { asLocalDate as d } from '../time/localDate';
import { resolveTracking } from '../tracking';

const TODAY = d('2026-10-22'); // Thursday

const everyDay = {
  weekdaysMask: maskFromWeekdays([1, 2, 3, 4, 5, 6, 7]),
  startLocalDate: d('2026-10-14'),
  archivedLocalDate: null,
  status: 'active' as const,
  polarity: 'build' as const,
};

const done = (...dates: string[]) => dates.map((date) => ({ localDate: d(date), status: 'done' as const }));

describe('habitRegularityGrid', () => {
  it('builds Monday-first columns ending with the current week', () => {
    const grid = habitRegularityGrid(everyDay, [], TODAY, 2);
    expect(grid).toHaveLength(2);
    expect(grid.every((column) => column.length === 7)).toBe(true);
    expect(grid[0]?.[0]?.date).toBe('2026-10-12');
    expect(grid[1]?.[6]?.date).toBe('2026-10-25');
  });

  it('maps each day to done / missed / pending / upcoming / absent', () => {
    const grid = habitRegularityGrid(everyDay, done('2026-10-14', '2026-10-15'), TODAY, 2);
    const states = grid.flat().map((cell) => cell.state);
    expect(states).toEqual([
      'absent', // Mon 12 (before the habit)
      'absent', // Tue 13
      'done', // Wed 14
      'done', // Thu 15
      'missed', // Fri 16
      'missed', // Sat 17
      'missed', // Sun 18
      'missed', // Mon 19
      'missed', // Tue 20
      'missed', // Wed 21
      'pending', // Thu 22 = today
      'upcoming', // Fri 23
      'upcoming',
      'upcoming',
    ]);
  });

  it('marks non-planned weekdays as rest and days after archiving as absent', () => {
    const thursdays = { ...everyDay, weekdaysMask: maskFromWeekdays([4]), archivedLocalDate: d('2026-10-20'), status: 'archived' as const };
    const states = habitRegularityGrid(thursdays, [], TODAY, 2).flat().map((cell) => cell.state);
    expect(states[3]).toBe('missed'); // Thu 15: planned, not done
    expect(states[4]).toBe('rest'); // Fri 16: not a habit day
    expect(states[10]).toBe('absent'); // Thu 22: after the habit was archived
  });

  it('shows a done habit today as done', () => {
    const cell = habitRegularityGrid(everyDay, done('2026-10-22'), TODAY, 1).flat().find((c) => c.date === TODAY);
    expect(cell?.state).toBe('done');
  });
});

describe('habitRegularity', () => {
  const grid = habitRegularityGrid(everyDay, done('2026-10-14', '2026-10-15', '2026-10-16', '2026-10-19', '2026-10-20', '2026-10-21'), TODAY, 2);

  it('counts done and planned days up to today, an unfinished today is not a miss', () => {
    const result = habitRegularity(grid);
    expect(result.done).toBe(6);
    expect(result.planned).toBe(8);
    expect(result.ratePercent).toBe(75);
  });

  it('computes the current and best streak; a pending today keeps the streak alive', () => {
    const result = habitRegularity(grid);
    expect(result.currentStreak).toBe(3);
    expect(result.bestStreak).toBe(3);
  });

  it('extends the streak once today is done and resets it on a miss', () => {
    const withToday = habitRegularityGrid(everyDay, done('2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22'), TODAY, 2);
    expect(habitRegularity(withToday).currentStreak).toBe(4);
    const missedYesterday = habitRegularityGrid(everyDay, done('2026-10-19', '2026-10-20', '2026-10-22'), TODAY, 2);
    expect(habitRegularity(missedYesterday).currentStreak).toBe(1);
  });

  it('has no rate before any planned day', () => {
    const empty = habitRegularity(habitRegularityGrid({ ...everyDay, startLocalDate: d('2026-10-30') }, [], TODAY, 2));
    expect(empty).toEqual({ done: 0, planned: 0, ratePercent: null, currentStreak: 0, bestStreak: 0 });
  });
});

describe('habit aggregates for stats cards', () => {
  const habit = {
    ...everyDay,
    id: 'h1',
    title: 'Read',
    color: '#4C9BFF',
    icon: 'book',
    categoryId: null,
    reminderTime: null,
    tracking: resolveTracking({}),
    createdAt: 0,
    updatedAt: 0,
  };
  const habits = [habit];
  const occurrences = done('2026-10-19', '2026-10-20', '2026-10-21').map((row, index) => ({
    id: `o${index}`,
    habitId: habit.id,
    completedAt: 0,
    progress: 0,
    createdAt: 0,
    updatedAt: 0,
    ...row,
  }));

  it('sums planned completions across habits and days', () => {
    expect(habitDayProgressAll(habits, occurrences, TODAY, TODAY)).toEqual({ done: 0, planned: 1 });
    expect(habitProgressOverRange(habits, occurrences, d('2026-10-19'), TODAY, TODAY)).toEqual({ done: 3, planned: 4 });
  });

  it('reports the best current streak as of a date', () => {
    expect(maxHabitCurrentStreakAsOf(habits, occurrences, TODAY)).toBe(3);
  });

  it('keeps the longest run even after the current streak breaks', () => {
    const broken = done('2026-10-14', '2026-10-15', '2026-10-16', '2026-10-21').map((row, index) => ({
      id: `b${index}`,
      habitId: habit.id,
      completedAt: 0,
      progress: 0,
      createdAt: 0,
      updatedAt: 0,
      ...row,
    }));
    expect(habitBestStreakAsOf(habit, broken, TODAY)).toBe(3);
    expect(habitCurrentStreakAsOf(habit, broken, TODAY)).toBe(1);
    expect(maxHabitCurrentStreakAsOf(habits, broken, TODAY)).toBe(1);
  });
});

describe('habitPeriodGrid', () => {
  it('has one row per week of the period and blanks the days outside it', () => {
    // October 2026: Thursday 1st → Saturday 31st, five weeks from Monday 28 Sept.
    const grid = habitPeriodGrid(everyDay, done('2026-10-14'), d('2026-10-01'), d('2026-10-31'), TODAY);
    expect(grid).toHaveLength(5);
    expect(grid[0]?.[0]).toEqual({ date: '2026-09-28', state: 'absent' });
    expect(grid[4]?.[6]).toEqual({ date: '2026-11-01', state: 'absent' });
    expect(grid.flat().find((cell) => cell.date === '2026-10-14')?.state).toBe('done');
  });

  it('follows the period, not today', () => {
    const grid = habitPeriodGrid(everyDay, done('2026-10-14', '2026-10-15'), d('2026-10-12'), d('2026-10-18'), TODAY);
    expect(grid).toHaveLength(1);
    expect(habitRegularity(grid)).toMatchObject({ done: 2, planned: 5, ratePercent: 40 });
  });
});

describe('habitDisplayRange', () => {
  it('shows a single day with its whole week', () => {
    expect(habitDisplayRange({ period: 'day', from: TODAY, to: TODAY })).toEqual({
      from: '2026-10-19',
      to: '2026-10-25',
    });
  });
});

describe('habitDailyCounts', () => {
  it('stacks the colors done each day over the planned count', () => {
    const from = d('2026-10-19');
    const to = d('2026-10-25');
    const a = habitPeriodGrid(everyDay, done('2026-10-19', '2026-10-20'), from, to, TODAY);
    const b = habitPeriodGrid(everyDay, done('2026-10-20'), from, to, TODAY);
    const days = habitDailyCounts([{ color: 'red', grid: a }, { color: 'blue', grid: b }], from, to, TODAY);
    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({ done: ['red'], planned: 2, future: false });
    expect(days[1]).toMatchObject({ done: ['red', 'blue'], planned: 2 });
    expect(days[6]).toMatchObject({ done: [], planned: 2, future: true });
  });
});
