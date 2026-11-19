/** @jest-environment node */
import {
  isPeriodKey,
  levelFromXp,
  listBoard,
  myRank,
  parseBoardQuery,
  parsePlayerId,
  parseSnapshotBody,
  periodDaysFor,
  powerParts,
  powerScore,
  toEntry,
  upsertSnapshot,
} from '../leaderboard';
import type { Queryable } from '../sync';

const HOUR = 3600;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString('base64');

function recorder(rows: Record<string, unknown>[] = []) {
  const calls: { text: string; params: unknown[] }[] = [];
  const db: Queryable = {
    query: async <R>(text: string, params: unknown[] = []) => {
      calls.push({ text, params });
      return { rows: rows as R[] };
    },
  };
  return { db, calls };
}

const stat = (over: Record<string, unknown> = {}) => ({
  period: 'week',
  key: '2026-11-02',
  focusSec: 4 * HOUR,
  activeDays: 3,
  spanDays: 4,
  screenAvgSec: null,
  screenDays: 0,
  ...over,
});
const body = (over: Record<string, unknown> = {}) => ({ pseudo: '  Ren ', totalXp: 400, stats: [stat()], ...over });

describe('rules', () => {
  it.each([
    ['week', '2026-11-02', 3, 7],
    ['month', '2026-11', 3, 30],
    ['month', '2028-02', 3, 29],
    ['all', 'all', 12, 30],
    ['all', 'all', 400, 400],
  ] as const)('%s %s spreads over the right days', (period, key, span, days) => {
    expect(periodDaysFor(period, key, span)).toBe(days);
  });

  it('scores nothing as the neutral screen part only', () => {
    expect(powerScore(powerParts({ focusSec: 0, activeDays: 0, periodDays: 7, screenAvgSec: null, screenDays: 0 }))).toBe(100);
  });

  it('scores a perfect week 1000 and caps focus', () => {
    const parts = powerParts({ focusSec: 7 * 20 * HOUR, activeDays: 7, periodDays: 7, screenAvgSec: HOUR, screenDays: 6 });
    expect(parts).toEqual({ focus: 1, consistency: 1, screen: 1 });
    expect(powerScore(parts)).toBe(1000);
  });

  it('ignores screen time measured on too few days', () => {
    expect(powerParts({ focusSec: 0, activeDays: 0, periodDays: 7, screenAvgSec: 60, screenDays: 1 }).screen).toBeNull();
    expect(powerParts({ focusSec: 0, activeDays: 0, periodDays: 7, screenAvgSec: 3.75 * HOUR, screenDays: 2 }).screen).toBeCloseTo(0.5);
  });

  it.each([
    [0, 1],
    [59, 1],
    [60, 2],
    [180, 3],
    [2700, 10],
  ])('%i XP is level %i', (xp, level) => {
    expect(levelFromXp(xp)).toBe(level);
  });
});

describe('parseBoardQuery', () => {
  it('accepts the three kinds of key', () => {
    expect(parseBoardQuery('week', '2026-11-02', 'power')).toEqual({ ok: true, value: { period: 'week', key: '2026-11-02', metric: 'power' } });
    expect(parseBoardQuery('month', '2026-11', 'discipline').ok).toBe(true);
    expect(parseBoardQuery('all', 'all', 'focus').ok).toBe(true);
  });

  it.each([
    ['day', '2026-11-02', 'power'],
    ['week', '2026-11-03', 'power'], // a Tuesday
    ['week', '2026-02-30', 'power'],
    ['month', '2026-13', 'power'],
    ['all', '2026', 'power'],
    ['week', '2026-11-02', 'xp'],
    ['week', undefined, 'power'],
  ])('rejects %s %s %s', (period, key, metric) => {
    expect(parseBoardQuery(period, key, metric).ok).toBe(false);
  });

  it('knows a Monday', () => {
    expect(isPeriodKey('week', '2028-02-28')).toBe(true);
    expect(isPeriodKey('week', '2028-02-29')).toBe(false);
  });
});

describe('parseSnapshotBody', () => {
  it('accepts a sound snapshot, trims the pseudo, keeps the photo when absent', () => {
    const parsed = parseSnapshotBody(body());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.pseudo).toBe('Ren');
    expect(parsed.value).not.toHaveProperty('avatar');
  });

  it('reads a JPEG photo and a removal', () => {
    const set = parseSnapshotBody(body({ avatar: { version: 'abc123', jpegBase64: JPEG } }));
    expect(set.ok && set.value.avatar?.jpeg[0]).toBe(0xff);
    const removed = parseSnapshotBody(body({ avatar: null }));
    expect(removed.ok && removed.value.avatar).toBeNull();
  });

  it.each([
    ['an empty pseudo', body({ pseudo: '   ' })],
    ['a long pseudo', body({ pseudo: 'x'.repeat(25) })],
    ['a control character', body({ pseudo: 'Re\u0007n' })],
    ['negative XP', body({ totalXp: -1 })],
    ['no stats', body({ stats: [] })],
    ['a duplicate period', body({ stats: [stat(), stat()] })],
    ['8 active days in a week', body({ stats: [stat({ activeDays: 8 })] })],
    ['17 h of focus a day', body({ stats: [stat({ focusSec: 7 * 17 * HOUR })] })],
    ['more active days than the span', body({ stats: [stat({ period: 'all', key: 'all', spanDays: 2, activeDays: 3 })] })],
    ['a 25 h screen day', body({ stats: [stat({ screenAvgSec: 25 * HOUR, screenDays: 3 })] })],
    ['a fractional value', body({ stats: [stat({ focusSec: 1.5 })] })],
    ['a PNG photo', body({ avatar: { version: 'v1', jpegBase64: Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64') } })],
    ['an oversized photo', body({ avatar: { version: 'v1', jpegBase64: Buffer.alloc(40_000, 0xff).toString('base64') } })],
    ['a bad version', body({ avatar: { version: 'V 1', jpegBase64: JPEG } })],
  ])('rejects %s', (_, input) => {
    expect(parseSnapshotBody(input).ok).toBe(false);
  });
});

it('accepts only uuids as player ids', () => {
  expect(parsePlayerId('6F1C2D3E-1111-4222-8333-444455556666')).toEqual({ ok: true, value: '6f1c2d3e-1111-4222-8333-444455556666' });
  expect(parsePlayerId('../etc').ok).toBe(false);
});

const ROW = {
  user_id: 'sub-1',
  player_id: '6f1c2d3e-1111-4222-8333-444455556666',
  pseudo: 'Ren',
  level: 4,
  total_xp: 400,
  avatar_version: 'abc',
  focus_sec: 7 * HOUR,
  active_days: 3,
  period_days: 7,
  screen_avg_sec: 2 * HOUR,
  screen_days: 1,
  power: 500,
  rank: 1,
  total: 12,
};

describe('storage', () => {
  it('upserts the player with its level, then each period with its Power', async () => {
    const { db, calls } = recorder([{ player_id: ROW.player_id }]);
    const parsed = parseSnapshotBody(body({ avatar: null }));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(await upsertSnapshot(db, 'sub-1', parsed.value)).toEqual({ playerId: ROW.player_id });
    expect(calls[0]?.params).toEqual(['sub-1', expect.any(String), 'Ren', 400, 4, null, null, 'remove']);
    // 4 h over 7 days, 3/7 active, screen unmeasured.
    const power = Math.round(1000 * (0.5 * (4 / 14) + 0.3 * (3 / 7) + 0.2 * 0.5));
    expect(calls[1]?.params).toEqual(['sub-1', 'week', '2026-11-02', 4 * HOUR, 3, 7, null, 0, power]);
  });

  it('keeps the stored photo when none is sent', async () => {
    const { db, calls } = recorder([{ player_id: ROW.player_id }]);
    const parsed = parseSnapshotBody(body());
    if (!parsed.ok) throw new Error(parsed.error);
    await upsertSnapshot(db, 'sub-1', parsed.value);
    expect(calls[0]?.params.at(-1)).toBe('keep');
  });

  it('ranks on a fixed ORDER BY and filters discipline to measured players', async () => {
    const { db, calls } = recorder([ROW]);
    const board = await listBoard(db, { period: 'week', key: '2026-11-02', metric: 'discipline' });
    expect(calls[0]?.text).toContain('ORDER BY s.screen_avg_sec ASC, s.focus_sec DESC');
    expect(calls[0]?.text).toContain('s.screen_avg_sec IS NOT NULL AND s.screen_days >= 2 AND s.active_days >= 1');
    expect(calls[0]?.params).toEqual(['week', '2026-11-02', 100]);
    expect(board.total).toBe(12);

    const power = recorder([ROW]);
    await listBoard(power.db, { period: 'week', key: '2026-11-02', metric: 'power' });
    expect(power.calls[0]?.text).toContain('ORDER BY s.power DESC, s.focus_sec DESC');
    expect(power.calls[0]?.text).not.toContain('screen_avg_sec IS NOT NULL');
  });

  it('maps a row to the public entry without the account id', () => {
    const entry = toEntry(ROW);
    expect(entry).toEqual({
      rank: 1,
      playerId: ROW.player_id,
      pseudo: 'Ren',
      level: 4,
      totalXp: 400,
      avatarUrl: `/leaderboard/avatars/${ROW.player_id}?v=abc`,
      power: 500,
      parts: { focus: 0.5, consistency: 0.429, screen: null },
      focusSec: 7 * HOUR,
      activeDays: 3,
      periodDays: 7,
      // Measured on one day only: not shown.
      screenAvgSec: null,
      moderated: false,
    });
    expect(JSON.stringify(entry)).not.toContain('sub-1');
  });

  it('finds my rank, or counts the board when I am not on it', async () => {
    const found = recorder([ROW]);
    expect(await myRank(found.db, 'sub-1', { period: 'week', key: '2026-11-02', metric: 'power' })).toMatchObject({
      me: { rank: 1 },
      total: 12,
    });
    expect(found.calls[0]?.params).toEqual(['week', '2026-11-02', 'sub-1']);

    const missing = recorder([]);
    expect(await myRank(missing.db, 'sub-2', { period: 'week', key: '2026-11-02', metric: 'power' })).toEqual({ me: null, total: 0 });
    expect(missing.calls).toHaveLength(2);
  });
});
