import {
  buildLeaderboardSnapshot,
  demoLeaderboardPlayers,
  entryFromStats,
  leaderboardPeriodDays,
  leaderboardPeriodKey,
  type LeaderboardEntry,
  type LeaderboardPeriodStats,
  parseLeaderboardBoard,
  parseMyRank,
  powerParts,
  powerScore,
  rankEntries,
} from '../leaderboard';
import { asLocalDate as d, localInstant } from '../time/localDate';

const HOUR = 3600;
const OPTIONS = { activeDayMinSec: 20 * 60 };
const CONFIG = {
  focusTargetSecPerDay: 2 * HOUR,
  screenFullSec: 1.5 * HOUR,
  screenZeroSec: 6 * HOUR,
  screenNeutral: 0.5,
  screenMinDays: 2,
  allTimeMinDays: 30,
  weights: { focus: 0.5, consistency: 0.3, screen: 0.2 },
} as const;

const at = (date: string, hour = 10, minute = 0) => localInstant(d(date), hour, minute);
// Thursday 2026-11-05: week from Monday 2026-11-02, month from 2026-11-01.
const TODAY = d('2026-11-05');

const byPeriod = (stats: LeaderboardPeriodStats[], period: LeaderboardPeriodStats['period']) => {
  const found = stats.find((s) => s.period === period);
  if (!found) throw new Error(`missing ${period}`);
  return found;
};

describe('leaderboardPeriodKey', () => {
  it.each([
    ['week', '2026-11-02'],
    ['month', '2026-11'],
    ['all', 'all'],
  ] as const)('%s → %s', (period, key) => {
    expect(leaderboardPeriodKey(period, TODAY)).toBe(key);
  });

  it('uses the Monday even on a Sunday', () => {
    expect(leaderboardPeriodKey('week', d('2026-11-08'))).toBe('2026-11-02');
  });
});

describe('buildLeaderboardSnapshot', () => {
  const sessions = [
    { startedAt: at('2026-10-20'), focusedSec: 2 * HOUR }, // previous week, previous month
    { startedAt: at('2026-11-01'), focusedSec: 30 * 60 }, // Sunday: this month, not this week
    { startedAt: at('2026-11-02'), focusedSec: 15 * 60 },
    { startedAt: at('2026-11-02', 14), focusedSec: 10 * 60 }, // same day: 25 min → active
    { startedAt: at('2026-11-03'), focusedSec: 10 * 60 }, // under 20 min → not active
    { startedAt: at('2026-11-04', 23, 50), focusedSec: 40 * 60 }, // crosses midnight: counted on its start day
  ];

  it('sums timer focus and active days per period', () => {
    const stats = buildLeaderboardSnapshot(
      { timerSessions: sessions, screenByDay: null, screenFirstDay: null, today: TODAY },
      OPTIONS,
    );
    expect(byPeriod(stats, 'week')).toEqual({
      period: 'week',
      key: '2026-11-02',
      focusSec: 75 * 60,
      activeDays: 2,
      spanDays: 4,
      screenAvgSec: null,
      screenDays: 0,
    });
    expect(byPeriod(stats, 'month')).toMatchObject({ key: '2026-11', focusSec: 105 * 60, activeDays: 3, spanDays: 5 });
    expect(byPeriod(stats, 'all')).toMatchObject({ key: 'all', focusSec: 225 * 60, activeDays: 4, spanDays: 17 });
  });

  it('starts all time today when nothing was measured yet', () => {
    const stats = buildLeaderboardSnapshot({ timerSessions: [], screenByDay: null, screenFirstDay: null, today: TODAY }, OPTIONS);
    expect(byPeriod(stats, 'all')).toMatchObject({ focusSec: 0, activeDays: 0, spanDays: 1 });
  });

  it('averages screen time over complete measured days only', () => {
    const screenByDay = new Map([
      [d('2026-11-01'), 10 * HOUR],
      [d('2026-11-02'), 2 * HOUR],
      [d('2026-11-03'), 4 * HOUR],
      // 2026-11-04 measured with no usage row: counts as 0
      [d('2026-11-05'), 9 * HOUR], // today: left out
    ]);
    const stats = buildLeaderboardSnapshot(
      { timerSessions: [], screenByDay, screenFirstDay: d('2026-11-01'), today: TODAY },
      OPTIONS,
    );
    expect(byPeriod(stats, 'week')).toMatchObject({ screenAvgSec: 2 * HOUR, screenDays: 3 });
    expect(byPeriod(stats, 'all')).toMatchObject({ screenAvgSec: 4 * HOUR, screenDays: 4 });
  });

  it('has no screen average on the first measured day', () => {
    const stats = buildLeaderboardSnapshot(
      { timerSessions: [], screenByDay: new Map(), screenFirstDay: TODAY, today: TODAY },
      OPTIONS,
    );
    expect(byPeriod(stats, 'week')).toMatchObject({ screenAvgSec: null, screenDays: 0 });
  });
});

describe('score', () => {
  it.each([
    ['week', '2026-11-02', 3, 7],
    ['month', '2026-11', 5, 30],
    ['month', '2028-02', 5, 29],
    ['all', 'all', 12, 30],
    ['all', 'all', 400, 400],
  ] as const)('%s %s spread over the right days', (period, key, span, days) => {
    expect(leaderboardPeriodDays(period, key, span, CONFIG)).toBe(days);
  });

  it('gives 0 with no activity and a neutral screen part when unmeasured', () => {
    const parts = powerParts({ focusSec: 0, activeDays: 0, screenAvgSec: null, screenDays: 0 }, 7, CONFIG);
    expect(parts).toEqual({ focus: 0, consistency: 0, screen: null });
    expect(powerScore(parts, CONFIG)).toBe(100);
  });

  it('gives 1000 for a perfect week', () => {
    const parts = powerParts({ focusSec: 7 * 2 * HOUR, activeDays: 7, screenAvgSec: HOUR, screenDays: 6 }, 7, CONFIG);
    expect(parts).toEqual({ focus: 1, consistency: 1, screen: 1 });
    expect(powerScore(parts, CONFIG)).toBe(1000);
  });

  it('caps focus at the daily target and scales screen time between its bounds', () => {
    const parts = powerParts({ focusSec: 7 * 10 * HOUR, activeDays: 3, screenAvgSec: 3.75 * HOUR, screenDays: 3 }, 7, CONFIG);
    expect(parts.focus).toBe(1);
    expect(parts.screen).toBeCloseTo(0.5);
    expect(powerScore(parts, CONFIG)).toBe(Math.round(1000 * (0.5 + (0.3 * 3) / 7 + 0.1)));
  });

  it('treats screen time measured on too few days as unmeasured', () => {
    expect(powerParts({ focusSec: 0, activeDays: 0, screenAvgSec: 600, screenDays: 1 }, 7, CONFIG).screen).toBeNull();
  });
});

const entry = (over: Partial<LeaderboardEntry> & { playerId: string }): LeaderboardEntry => ({
  rank: 1,
  pseudo: over.playerId,
  level: 1,
  totalXp: 0,
  avatarUrl: null,
  power: 0,
  parts: { focus: 0, consistency: 0, screen: null },
  focusSec: 0,
  activeDays: 0,
  periodDays: 7,
  screenAvgSec: null,
  ...over,
});

describe('rankEntries', () => {
  it('sorts by power then focus, sharing ranks on ties', () => {
    const ranked = rankEntries(
      [
        entry({ playerId: 'a', power: 500, focusSec: 10 }),
        entry({ playerId: 'b', power: 700 }),
        entry({ playerId: 'c', power: 500, focusSec: 10 }),
        entry({ playerId: 'd', power: 500, focusSec: 5 }),
      ],
      'power',
    );
    expect(ranked.map((e) => [e.playerId, e.rank])).toEqual([
      ['b', 1],
      ['a', 2],
      ['c', 2],
      ['d', 4],
    ]);
  });

  it('ranks discipline lowest first, only measured players with an active day', () => {
    const measured = { focus: 0, consistency: 0, screen: 0.5 };
    const ranked = rankEntries(
      [
        entry({ playerId: 'phone', screenAvgSec: 5 * HOUR, activeDays: 2, parts: measured }),
        entry({ playerId: 'monk', screenAvgSec: HOUR, activeDays: 1, parts: measured }),
        entry({ playerId: 'idle', screenAvgSec: 600, activeDays: 0, parts: measured }),
        entry({ playerId: 'ios', activeDays: 5 }),
      ],
      'discipline',
    );
    expect(ranked.map((e) => e.playerId)).toEqual(['monk', 'phone']);
  });
});

describe('parseLeaderboardBoard', () => {
  const raw = {
    rank: 1,
    playerId: '6f1c',
    pseudo: '  Ren  ',
    level: 4,
    totalXp: 400,
    avatarUrl: '/leaderboard/avatars/6f1c?v=abc',
    power: 640,
    parts: { focus: 0.8, consistency: 0.5, screen: null },
    focusSec: 3600,
    activeDays: 3,
    periodDays: 7,
    screenAvgSec: null,
  };
  const expected = { period: 'week', key: '2026-11-02', metric: 'power' } as const;

  it('keeps valid entries and trims the pseudo', () => {
    const board = parseLeaderboardBoard(
      { board: { ...expected, total: 12, entries: [raw, { ...raw, rank: 'x' }, { ...raw, playerId: 'z', rank: 2, power: 2000 }] } },
      expected,
    );
    expect(board?.total).toBe(12);
    expect(board?.entries).toHaveLength(1);
    expect(board?.entries[0]?.pseudo).toBe('Ren');
  });

  it('refuses an answer for another board', () => {
    expect(parseLeaderboardBoard({ board: { ...expected, metric: 'focus', total: 0, entries: [] } }, expected)).toBeNull();
    expect(parseLeaderboardBoard({ nope: true }, expected)).toBeNull();
  });

  it('reads my rank, joined or not', () => {
    expect(parseMyRank({ me: raw, total: 40 })).toMatchObject({ me: { rank: 1 }, total: 40 });
    expect(parseMyRank({ me: null, total: 40 })).toEqual({ me: null, total: 40 });
    expect(parseMyRank({ me: { rank: 0 }, total: 1 })).toBeNull();
  });
});

describe('demo players', () => {
  it('are deterministic and valid', () => {
    const a = demoLeaderboardPlayers('week', TODAY, 20, CONFIG);
    const b = demoLeaderboardPlayers('week', TODAY, 20, CONFIG);
    expect(a).toEqual(b);
    expect(a).toHaveLength(20);
    for (const player of a) {
      expect(player.power).toBeGreaterThanOrEqual(0);
      expect(player.power).toBeLessThanOrEqual(1000);
      expect(player.activeDays).toBeLessThanOrEqual(4);
    }
  });

  it('build "me" from the local snapshot', () => {
    const me = entryFromStats(
      { period: 'week', key: '2026-11-02', focusSec: 7 * 2 * HOUR, activeDays: 7, spanDays: 7, screenAvgSec: null, screenDays: 0 },
      { playerId: 'me', pseudo: 'Me', totalXp: 180, avatarUrl: null },
      CONFIG,
    );
    expect(me).toMatchObject({ level: 3, power: 900, periodDays: 7 });
  });
});
