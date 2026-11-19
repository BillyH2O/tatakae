import { habitBestStreakAsOf, habitCurrentStreakAsOf, maskFromWeekdays } from '../habits';
import type { MissionDay } from '../quests';
import {
  aggregateSamples,
  comparisonWindows,
  type DaySample,
  focusSamples,
  focusSpark,
  habitBestStreakSpark,
  habitCurrentStreakSpark,
  journalCompletionSpark,
  journalSamples,
  questSamples,
  questSpark,
  relativeChangePercent,
  sessionAvgSpark,
  sessionCountSpark,
  resolveTrend,
  sparkDataSpan,
  sparkWindow,
} from '../sparkline';
import { type CountedSession, periodRange } from '../stats';
import { addDays, asLocalDate as d, localInstant } from '../time/localDate';
import { resolveTracking } from '../tracking';
import { buildFocusByDay, type FocusByDay } from '../totals';
import { EMPTY_JOURNAL_DRAFT } from '../journal';
import type { Habit, HabitOccurrence, JournalDraft } from '../types';

const TODAY = d('2026-10-22'); // Thursday
const START = d('2026-01-01');

const byDay = (entries: Record<string, number>): FocusByDay =>
  new Map(Object.entries(entries).map(([date, sec]) => [d(date), sec]));

const days = (from: string, to: string, make: (date: string) => number): DaySample[] => {
  const out: DaySample[] = [];
  for (let date = d(from); date <= d(to); date = addDays(date, 1)) out.push({ date, amount: make(date) });
  return out;
};

describe('aggregateSamples', () => {
  it('daily: one point per day, unrecorded days stay null', () => {
    const points = aggregateSamples(
      [
        { date: d('2026-10-19'), amount: 60 },
        { date: d('2026-10-20'), amount: 0 },
        { date: d('2026-10-21'), amount: null },
      ],
      'day',
    );
    expect(points.map((p) => p.value)).toEqual([60, 0, null]);
    expect(points.map((p) => p.complete)).toEqual([true, true, false]);
  });

  it('weekly: Monday-aligned sums, the last week flagged incomplete', () => {
    const samples = days('2026-10-12', '2026-10-22', () => 10); // Mon 12 → Thu 22
    const points = aggregateSamples(samples, 'week');
    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({ start: d('2026-10-12'), end: d('2026-10-18'), value: 70, complete: true });
    expect(points[1]).toMatchObject({ start: d('2026-10-19'), end: d('2026-10-25'), value: 40, complete: false });
  });

  it('monthly: calendar months with their real length', () => {
    const samples = days('2026-02-01', '2026-03-31', () => 1);
    const points = aggregateSamples(samples, 'month');
    expect(points.map((p) => p.value)).toEqual([28, 31]);
    expect(points.every((p) => p.complete)).toBe(true);
  });

  it('custom range cutting weeks on both ends gives two incomplete weekly points', () => {
    const points = aggregateSamples(days('2026-10-14', '2026-10-21', () => 5), 'week'); // Wed → Wed
    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({ value: 25, complete: false }); // Wed..Sun
    expect(points[1]).toMatchObject({ value: 15, complete: false }); // Mon..Wed
  });

  it('ratio mode weights days by what was due, not by the average of daily rates', () => {
    const samples: DaySample[] = [
      { date: d('2026-10-19'), amount: 1, of: 1 }, // 100 %
      { date: d('2026-10-20'), amount: 1, of: 9 }, // 11 %
    ];
    const [week] = aggregateSamples(samples, 'week', 'ratio');
    expect(week?.value).toBeCloseTo(0.2); // 2 / 10
  });

  it('ratio mode: nothing due is no value, not 0 %', () => {
    const [point] = aggregateSamples([{ date: d('2026-10-19'), amount: 0, of: 0 }], 'day', 'ratio');
    expect(point?.value).toBeNull();
  });
});

describe('focusSamples: missing and zero values', () => {
  it('a quiet day is a real 0; future and pre-use days are not recorded', () => {
    const samples = focusSamples(byDay({ '2026-10-21': 600 }), d('2026-10-19'), d('2026-10-24'), TODAY, d('2026-10-20'));
    expect(samples.map((s) => s.amount)).toEqual([
      null, // before the first day of use
      0, // quiet day
      600,
      0, // today, nothing yet
      null, // future
      null,
    ]);
  });
});

describe('time zone, DST and midnight', () => {
  it('splits a session crossing midnight into the two local days', () => {
    const start = localInstant(d('2026-10-21'), 23, 30);
    const map = buildFocusByDay([], {
      session: { mode: 'stopwatch', plannedSec: null, startedAt: start },
      pauses: [],
      now: start + 60 * 60_000,
    });
    const points = aggregateSamples(focusSamples(map, d('2026-10-21'), d('2026-10-22'), TODAY, START), 'day');
    expect(points.map((p) => p.value)).toEqual([1800, 1800]);
  });

  it('keeps one point per calendar day over the 25-hour DST-end day (Europe/Paris, 2026-10-25)', () => {
    // 23:00 CEST on the 24th, 4 real hours of focus: 1 h on the 24th, 3 h on the 25th.
    const start = localInstant(d('2026-10-24'), 23, 0);
    const map = buildFocusByDay([], {
      session: { mode: 'stopwatch', plannedSec: null, startedAt: start },
      pauses: [],
      now: start + 4 * 3_600_000,
    });
    const today = d('2026-10-26');
    const points = aggregateSamples(focusSamples(map, d('2026-10-24'), d('2026-10-26'), today, START), 'day');
    expect(points.map((p) => p.value)).toEqual([3600, 10_800, 0]);
  });

  it('weekly and monthly buckets cover whole calendar days across DST changes', () => {
    const october = aggregateSamples(days('2026-10-01', '2026-10-31', () => 1), 'month');
    expect(october[0]).toMatchObject({ value: 31, complete: true });
    const dstWeek = aggregateSamples(days('2026-10-19', '2026-10-25', () => 1), 'week'); // week of the 25-hour day
    expect(dstWeek[0]).toMatchObject({ value: 7, complete: true });
    const springWeek = aggregateSamples(days('2026-03-23', '2026-03-29', () => 1), 'week'); // 23-hour day on the 29th
    expect(springWeek[0]).toMatchObject({ value: 7, complete: true });
  });
});

describe('sparkWindow / sparkDataSpan', () => {
  it('a single day is drawn over the trailing week; week and month use the period itself', () => {
    expect(sparkWindow(periodRange('day', TODAY))).toEqual({ from: d('2026-10-16'), to: TODAY });
    expect(sparkWindow(periodRange('week', TODAY))).toEqual({ from: d('2026-10-19'), to: d('2026-10-25') });
    expect(sparkWindow(periodRange('month', TODAY))).toEqual({ from: d('2026-10-01'), to: d('2026-10-31') });
  });

  it('data span reaches back to the previous period', () => {
    expect(sparkDataSpan(periodRange('week', TODAY))).toEqual({ from: d('2026-10-12'), to: d('2026-10-25') });
    expect(sparkDataSpan(periodRange('month', TODAY))).toEqual({ from: d('2026-09-01'), to: d('2026-10-31') });
    expect(sparkDataSpan(periodRange('day', TODAY))).toEqual({ from: d('2026-10-16'), to: TODAY });
  });
});

describe('comparisonWindows: incomplete periods', () => {
  it('compares the elapsed days with the same number of days of the previous period', () => {
    const windows = comparisonWindows(periodRange('week', TODAY), TODAY, START); // Mon..Thu = 4 days
    expect(windows.current).toEqual({ from: d('2026-10-19'), to: d('2026-10-22') });
    expect(windows.previous).toEqual({ from: d('2026-10-12'), to: d('2026-10-15') });
  });

  it('a finished period is compared whole', () => {
    const windows = comparisonWindows(periodRange('week', d('2026-10-14')), TODAY, START);
    expect(windows.current).toEqual({ from: d('2026-10-12'), to: d('2026-10-18') });
    expect(windows.previous).toEqual({ from: d('2026-10-05'), to: d('2026-10-11') });
  });

  it('a month longer than the previous one is cut to the shorter length', () => {
    const windows = comparisonWindows(periodRange('month', d('2026-10-10')), d('2026-10-31'), START);
    expect(windows.current).toEqual({ from: d('2026-10-01'), to: d('2026-10-30') });
    expect(windows.previous).toEqual({ from: d('2026-09-01'), to: d('2026-09-30') });
  });

  it('has nothing to compare for a period that has not started', () => {
    expect(comparisonWindows(periodRange('week', d('2026-10-28')), TODAY, START)).toEqual({ current: null, previous: null });
  });

  it('has no valid previous period when it starts before the first day of use', () => {
    const windows = comparisonWindows(periodRange('week', TODAY), TODAY, d('2026-10-14'));
    expect(windows.current).not.toBeNull();
    expect(windows.previous).toBeNull();
  });
});

describe('trends', () => {
  it('relative change needs a baseline', () => {
    expect(relativeChangePercent(150, 100)).toBe(50);
    expect(relativeChangePercent(50, 100)).toBe(-50);
    expect(relativeChangePercent(0, 0)).toBe(0);
    expect(relativeChangePercent(10, 0)).toBeNull();
  });

  it('higher is better: up is improving, down is declining', () => {
    expect(resolveTrend(12, 'higherIsBetter')).toBe('improving');
    expect(resolveTrend(-12, 'higherIsBetter')).toBe('declining');
  });

  it('lower is better flips the colors (screen time)', () => {
    expect(resolveTrend(-28, 'lowerIsBetter')).toBe('improving');
    expect(resolveTrend(28, 'lowerIsBetter')).toBe('declining');
  });

  it('small moves are stable and no baseline is unknown', () => {
    expect(resolveTrend(1.9, 'higherIsBetter', 2)).toBe('stable');
    expect(resolveTrend(-1.9, 'lowerIsBetter', 2)).toBe('stable');
    expect(resolveTrend(null, 'higherIsBetter')).toBe('unknown');
  });
});

describe('focusSpark', () => {
  const week = periodRange('week', TODAY);

  it('positive trend: more focus than the same days of last week', () => {
    const spark = focusSpark(
      byDay({ '2026-10-12': 3600, '2026-10-13': 3600, '2026-10-19': 3600, '2026-10-20': 5400, '2026-10-21': 3600 }),
      week,
      TODAY,
      START,
    );
    expect(spark.changePercent).toBeCloseTo(((12_600 - 7200) / 7200) * 100);
    expect(spark.trend).toBe('improving');
  });

  it('negative trend', () => {
    const spark = focusSpark(byDay({ '2026-10-12': 7200, '2026-10-19': 3600 }), week, TODAY, START);
    expect(spark.changePercent).toBe(-50);
    expect(spark.trend).toBe('declining');
  });

  it('the curve is the real daily history and the future stays empty (period in progress)', () => {
    const spark = focusSpark(byDay({ '2026-10-19': 60, '2026-10-21': 180 }), week, TODAY, START);
    expect(spark.values).toEqual([60, 0, 180, 0, null, null, null]);
    expect(spark.partial).toBe(true);
    expect(spark.hasData).toBe(true);
  });

  it('a late-week sparkline is not penalised by the days that have not happened yet', () => {
    // Same 4 elapsed days both weeks: equal focus is stable, not -50 %.
    const spark = focusSpark(byDay({ '2026-10-12': 600, '2026-10-19': 600 }), week, TODAY, START);
    expect(spark.changePercent).toBe(0);
    expect(spark.trend).toBe('stable');
  });

  it('no valid previous period: the curve is still drawn, the trend is unknown', () => {
    const spark = focusSpark(byDay({ '2026-10-19': 600 }), week, TODAY, d('2026-10-19'));
    expect(spark.trend).toBe('unknown');
    expect(spark.changePercent).toBeNull();
    expect(spark.values[0]).toBe(600);
  });

  it('previous period at zero gives no baseline', () => {
    const spark = focusSpark(byDay({ '2026-10-19': 600 }), week, TODAY, START);
    expect(spark.changePercent).toBeNull();
    expect(spark.trend).toBe('unknown');
  });

  it('single day period draws the trailing week and compares with the previous day', () => {
    const spark = focusSpark(byDay({ '2026-10-21': 1000, '2026-10-22': 1500 }), periodRange('day', TODAY), TODAY, START);
    expect(spark.values).toHaveLength(7);
    expect(spark.values.at(-1)).toBe(1500);
    expect(spark.changePercent).toBe(50);
  });

  it('weekly interval on a month gives incomplete edge weeks', () => {
    const spark = focusSpark(byDay({}), periodRange('month', TODAY), TODAY, START, 'week');
    expect(spark.values).toHaveLength(5);
    expect(spark.partial).toBe(true);
  });

  it('no recorded day at all has no data', () => {
    const spark = focusSpark(byDay({}), periodRange('week', d('2026-10-28')), TODAY, START);
    expect(spark.hasData).toBe(false);
  });
});

describe('session sparks', () => {
  const week = periodRange('week', TODAY);
  const at = (date: string, hour: number) => localInstant(d(date), hour, 0);

  const sessions: CountedSession[] = [
    { startedAt: at('2026-10-19', 10), focusedSec: 1800 },
    { startedAt: at('2026-10-19', 14), focusedSec: 900 },
    { startedAt: at('2026-10-20', 9), focusedSec: 3600 },
    { startedAt: at('2026-10-12', 11), focusedSec: 1200 },
  ];

  it('session count curve counts starts per day', () => {
    const spark = sessionCountSpark(sessions, week, TODAY, START);
    expect(spark.values).toEqual([2, 1, 0, 0, null, null, null]);
    expect(spark.trend).toBe('improving');
  });

  it('session average skips days without a session', () => {
    const spark = sessionAvgSpark(sessions, week, TODAY, START);
    expect(spark.values[0]).toBe(1350);
    expect(spark.values[1]).toBe(3600);
    expect(spark.values[2]).toBeNull();
  });
});

describe('questSpark: completion rate', () => {
  const missionDay = (date: string, done: number, total: number): MissionDay => ({ date: d(date), done, total });
  const week = periodRange('week', TODAY);

  const history: MissionDay[] = [
    missionDay('2026-10-12', 1, 4),
    missionDay('2026-10-13', 1, 4),
    missionDay('2026-10-14', 0, 0),
    missionDay('2026-10-15', 0, 2),
    missionDay('2026-10-19', 3, 4),
    missionDay('2026-10-20', 2, 2),
    missionDay('2026-10-21', 0, 0),
    missionDay('2026-10-22', 1, 2),
  ];

  it('daily curve is the rate of the day; nothing due is a gap, the future is empty', () => {
    const spark = questSpark(history, week, TODAY, START);
    expect(spark.values).toEqual([0.75, 1, null, 0.5, null, null, null]);
  });

  it('improved completion rate is improving, measured in points over the same days', () => {
    const spark = questSpark(history, week, TODAY, START);
    // current 6/8 = 75 %, previous 2/10 = 20 %
    expect(spark.changePercent).toBeCloseTo(55);
    expect(spark.trend).toBe('improving');
  });

  it('lower completion rate is declining', () => {
    const spark = questSpark(
      [missionDay('2026-10-12', 4, 4), missionDay('2026-10-19', 1, 4)],
      week,
      TODAY,
      START,
    );
    expect(spark.changePercent).toBeCloseTo(-75);
    expect(spark.trend).toBe('declining');
  });

  it('a period with nothing due has no rate to compare', () => {
    const spark = questSpark([missionDay('2026-10-12', 1, 2)], week, TODAY, START);
    expect(spark.changePercent).toBeNull();
    expect(spark.trend).toBe('unknown');
  });

  it('questSamples drops days before the first day of use and in the future', () => {
    const samples = questSamples(history, d('2026-10-12'), d('2026-10-24'), TODAY, d('2026-10-13'));
    expect(samples[0]?.amount).toBeNull();
    expect(samples[1]).toMatchObject({ amount: 1, of: 4 });
    expect(samples.at(-1)?.amount).toBeNull();
  });
});

describe('one habit streak sparks', () => {
  it('tracks best and current streak through the week', () => {
    const habit: Habit = {
      id: 'h1',
      title: 'Read',
      color: '#4C9BFF',
      icon: 'book',
      categoryId: null,
      weekdaysMask: maskFromWeekdays([1, 2, 3, 4, 5, 6, 7]),
      reminderTime: null,
      status: 'active',
      polarity: 'build',
      startLocalDate: d('2026-10-01'),
      archivedLocalDate: null,
      tracking: resolveTracking({}),
      createdAt: 0,
      updatedAt: 0,
    };
    const occurrences: HabitOccurrence[] = ['2026-10-12', '2026-10-19', '2026-10-20'].map((date, index) => ({
      id: `o${index}`,
      habitId: habit.id,
      localDate: d(date),
      status: 'done' as const,
      completedAt: 0,
      progress: 0,
      createdAt: 0,
      updatedAt: 0,
    }));
    const week = periodRange('week', TODAY);
    const best = habitBestStreakSpark(habit, occurrences, week, TODAY, START);
    expect(best.values).toEqual([1, 2, 2, 2, null, null, null]);
    expect(best.values[3]).toBe(habitBestStreakAsOf(habit, occurrences, TODAY));
    expect(best.changePercent).toBeCloseTo(100);
    expect(best.trend).toBe('improving');

    const current = habitCurrentStreakSpark(habit, occurrences, week, TODAY, START);
    // Wednesday is still open on that day, so the Tuesday run holds until Thursday marks it missed.
    expect(current.values).toEqual([1, 2, 2, 0, null, null, null]);
    expect(current.values[3]).toBe(habitCurrentStreakAsOf(habit, occurrences, TODAY));
    expect(current.changePercent).toBe(0);
    expect(current.trend).toBe('stable');
  });
});

describe('journalCompletionSpark', () => {
  const full: JournalDraft = {
    mood: 'good',
    energy: 50,
    mainTheme: 'progress',
    ideas: 'a',
    wentWell: 'b',
    wentBadly: 'c',
    toImprove: 'd',
  };
  const entry = (date: string, draft: JournalDraft = full) => ({ ...draft, localDate: d(date) });

  it('a complete entry is 1, a partial or missing day is 0, a future day is not recorded', () => {
    const samples = journalSamples(
      [entry('2026-10-19'), entry('2026-10-20', { ...EMPTY_JOURNAL_DRAFT, mood: 'great' })],
      d('2026-10-19'),
      d('2026-10-23'),
      TODAY,
      START,
    );
    expect(samples.map((sample) => sample.amount)).toEqual([1, 0, 0, 0, null]);
  });

  it('compares the completion rate with the same elapsed days of the previous week, in points', () => {
    // This week Mon–Thu: 2 of 4. Previous week Mon–Thu: 1 of 4.
    const spark = journalCompletionSpark(
      [entry('2026-10-13'), entry('2026-10-19'), entry('2026-10-22')],
      periodRange('week', TODAY),
      TODAY,
      START,
    );
    expect(spark.values).toEqual([1, 0, 0, 1, null, null, null]);
    expect(spark.changePercent).toBeCloseTo(25);
    expect(spark.trend).toBe('improving');
  });

  it('has no baseline before the first day of use', () => {
    const spark = journalCompletionSpark([entry('2026-10-20')], periodRange('week', TODAY), TODAY, d('2026-10-19'));
    expect(spark.changePercent).toBeNull();
    expect(spark.values.slice(0, 4)).toEqual([0, 1, 0, 0]);
  });
});
