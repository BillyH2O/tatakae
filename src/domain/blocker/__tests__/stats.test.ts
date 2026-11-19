import { asLocalDate as d } from '../../time/localDate';
import {
  type BlockEntry,
  blockedSecBetween,
  blockedSecBySource,
  blockerStats,
  blockSecondsByDay,
  completedBlocksByDay,
} from '../stats';

const at = (y: number, m: number, day: number, h: number, min = 0) => new Date(y, m - 1, day, h, min).getTime();
const TODAY = d('2026-10-22'); // Thursday

const entry = (partial: Partial<BlockEntry> & Pick<BlockEntry, 'startedAt' | 'endedAt'>): BlockEntry => ({
  id: String(partial.startedAt),
  source: 'manual',
  durationSec: null,
  outcome: 'completed',
  ...partial,
});

describe('App Blocker statistics', () => {
  const entries: BlockEntry[] = [
    entry({ startedAt: at(2026, 10, 22, 9, 0), endedAt: at(2026, 10, 22, 10, 0) }), // today 60 min
    entry({ startedAt: at(2026, 10, 21, 23, 30), endedAt: at(2026, 10, 22, 0, 30) }), // 30 + 30 across midnight
    entry({ startedAt: at(2026, 10, 20, 14, 0), endedAt: at(2026, 10, 20, 14, 20), outcome: 'ended_early' }),
    entry({
      startedAt: at(2026, 10, 19, 8, 0),
      endedAt: at(2026, 10, 19, 9, 0),
      source: 'pomodoro',
      durationSec: 25 * 60, // paused for 35 minutes: only focus counts
    }),
    entry({ startedAt: at(2026, 10, 2, 8, 0), endedAt: at(2026, 10, 2, 9, 0) }),
  ];

  it('aggregates per period, splitting a session at midnight', () => {
    const stats = blockerStats(entries, TODAY);
    expect(stats.todaySec).toBe(90 * 60);
    expect(stats.weekSec).toBe((90 + 30 + 20 + 25) * 60); // week starts Monday 19
    expect(stats.monthSec).toBe((90 + 30 + 20 + 25 + 60) * 60);
    expect(stats.totalSec).toBe(stats.monthSec);
  });

  it('counts completed vs ended early, average and longest completed', () => {
    const stats = blockerStats(entries, TODAY);
    expect(stats.completedCount).toBe(4);
    expect(stats.endedEarlyCount).toBe(1);
    expect(stats.longestCompletedSec).toBe(60 * 60);
    expect(stats.averageCompletedSec).toBe(Math.round(((60 + 60 + 25 + 60) * 60) / 4));
  });

  it('computes the streak of days with a completed block', () => {
    expect(blockerStats(entries, TODAY).streakDays).toBe(2); // 21 and 22 (20 was ended early)
    // Nothing yet today: the streak still counts up to yesterday.
    expect(blockerStats(entries.slice(1), d('2026-10-23')).streakDays).toBe(2);
    expect(blockerStats([], TODAY).streakDays).toBe(0);
  });

  it('counts completed blocks on the day they started', () => {
    const byDay = completedBlocksByDay(entries);
    expect(byDay.get(d('2026-10-22'))).toBe(1);
    expect(byDay.get(d('2026-10-21'))).toBe(1); // started before midnight
    expect(byDay.get(d('2026-10-20'))).toBeUndefined(); // ended early
    expect(byDay.get(d('2026-10-19'))).toBe(1);
  });

  it('splits the blocked time of a range by source', () => {
    expect(blockedSecBySource(entries, d('2026-10-19'), d('2026-10-22'))).toEqual({
      manual: (60 + 60 + 20) * 60,
      pomodoro: 25 * 60,
    });
  });
});

describe('blockedSecBetween', () => {
  it('sums the blocked seconds of the days in the range, split at midnight', () => {
    const byDay = blockSecondsByDay([
      entry({ startedAt: at(2026, 10, 21, 23, 30), endedAt: at(2026, 10, 22, 0, 30) }),
      entry({ startedAt: at(2026, 10, 15, 9, 0), endedAt: at(2026, 10, 15, 10, 0) }),
    ]);
    expect(blockedSecBetween(byDay, d('2026-10-19'), d('2026-10-25'))).toBe(3600);
    expect(blockedSecBetween(byDay, d('2026-10-22'), d('2026-10-22'))).toBe(1800);
  });
});
