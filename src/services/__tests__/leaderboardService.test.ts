/** @jest-environment node */
import { createProfile } from '../../db/repositories';
import { asLocalDate as d, localInstant } from '../../domain/time/localDate';
import { createMigratedDb } from '../../test/factories';
import { createFakeClock, createSequentialIds } from '../../test/fakeClock';
import type { LeaderboardSnapshotBody } from '../leaderboard/leaderboardApi';
import {
  DEMO_ME_ID,
  getLeaderboardCaches,
  getLeaderboardMembership,
  joinLeaderboard,
  leaveLeaderboard,
  loadDemoLeaderboard,
  pushLeaderboard,
  refreshLeaderboard,
  setLeaderboardPhotoShared,
} from '../leaderboardService';
import { EventQuestApiError } from '../questBoard/eventQuestApi';
import { finishSession, startSession } from '../sessionService';
import { AuthError } from '../sync/authClient';

jest.mock('../leaderboard/avatarThumbnail', () => ({ avatarThumbnail: jest.fn(async () => null) }));

const MIN = 60_000;
// Thursday: the week started on Monday 2026-11-02.
const NOW = localInstant(d('2026-11-05'), 9, 0);

async function setup(avatarUri: string | null = 'file:///avatars/me.jpg') {
  const db = await createMigratedDb(NOW);
  await createProfile(db, { displayName: 'Ren', avatarUri, startLocalDate: d('2026-11-01') }, NOW);
  const env = { db, clock: createFakeClock(NOW), newId: createSequentialIds('l') };
  return env;
}
type Env = Awaited<ReturnType<typeof setup>>;

async function focus(env: Env, minutes: number) {
  const started = await startSession(env.db, env.clock, env.newId, {
    mode: 'countdown',
    plannedSec: minutes * 60,
    categoryId: null,
    taskId: null,
    habitOccurrenceId: null,
  });
  if (!started.ok) throw new Error('refused');
  env.clock.advance(minutes * MIN);
  await finishSession(env.db, env.clock, env.newId, started.sessionId);
}

function recorder(answer: { playerId: string | null } = { playerId: 'p-1' }) {
  const bodies: LeaderboardSnapshotBody[] = [];
  return {
    bodies,
    put: async (body: LeaderboardSnapshotBody) => {
      bodies.push(body);
      return answer;
    },
  };
}

const deps = (put: (body: LeaderboardSnapshotBody) => Promise<{ playerId: string | null }>, photo = 'v1') => ({
  put,
  measuresScreenTime: async () => false,
  thumbnail: async (uri: string | null) => (uri ? { version: photo, jpegBase64: '/9j/AA==' } : null),
});

describe('leaderboard membership and push', () => {
  it('sends nothing before the player joins', async () => {
    const env = await setup();
    const rec = recorder();
    expect(await pushLeaderboard(env.db, env.clock, { force: true, ...deps(rec.put) })).toBe('skipped');
    expect(rec.bodies).toEqual([]);
  });

  it('joins with a measured snapshot, the photo, then throttles and only resends a changed photo', async () => {
    const env = await setup();
    await focus(env, 30);
    const rec = recorder();
    await joinLeaderboard(env.db, env.clock, { sharePhoto: true, ...deps(rec.put) });

    expect(rec.bodies[0]).toMatchObject({ pseudo: 'Ren', totalXp: 30, avatar: { version: 'v1' } });
    expect(rec.bodies[0]?.stats.find((s) => s.period === 'week')).toMatchObject({
      key: '2026-11-02',
      focusSec: 30 * 60,
      activeDays: 1,
      screenAvgSec: null,
    });
    expect(await getLeaderboardMembership(env.db)).toMatchObject({ joined: true, playerId: 'p-1', avatarVersion: 'v1' });

    expect(await pushLeaderboard(env.db, env.clock, deps(rec.put))).toBe('throttled');
    env.clock.advance(6 * MIN);
    expect(await pushLeaderboard(env.db, env.clock, deps(rec.put))).toBe('sent');
    expect(rec.bodies[1]).not.toHaveProperty('avatar');

    expect(await pushLeaderboard(env.db, env.clock, { force: true, ...deps(rec.put, 'v2') })).toBe('sent');
    expect(rec.bodies[2]?.avatar).toMatchObject({ version: 'v2' });
  });

  it('removes the photo when sharing is turned off', async () => {
    const env = await setup();
    const rec = recorder();
    await joinLeaderboard(env.db, env.clock, { sharePhoto: true, ...deps(rec.put) });
    await setLeaderboardPhotoShared(env.db, env.clock, false, deps(rec.put));
    expect(rec.bodies[1]?.avatar).toBeNull();
    expect(await getLeaderboardMembership(env.db)).toMatchObject({ sharePhoto: false, avatarVersion: null });
  });

  it('stays out when the first send fails', async () => {
    const env = await setup();
    const failing = async () => {
      throw new AuthError('network');
    };
    await expect(joinLeaderboard(env.db, env.clock, { sharePhoto: true, ...deps(failing) })).rejects.toThrow(AuthError);
    expect((await getLeaderboardMembership(env.db)).joined).toBe(false);
  });

  it.each([
    [new AuthError('expired'), 'signedOut'],
    [new AuthError('network'), 'offline'],
    [new EventQuestApiError('server'), 'offline'],
    [new EventQuestApiError('too_soon'), 'throttled'],
  ] as const)('maps %s to %s without throwing', async (error, outcome) => {
    const env = await setup();
    await joinLeaderboard(env.db, env.clock, { sharePhoto: true, ...deps(recorder().put) });
    const failing = async () => {
      throw error;
    };
    expect(await pushLeaderboard(env.db, env.clock, { force: true, ...deps(failing) })).toBe(outcome);
  });

  it('leaves: membership reset and my cached rows dropped', async () => {
    const env = await setup();
    await joinLeaderboard(env.db, env.clock, { sharePhoto: true, ...deps(recorder().put) });
    const leave = jest.fn(async () => undefined);
    await leaveLeaderboard(env.db, env.clock, { leave });
    expect(leave).toHaveBeenCalled();
    expect((await getLeaderboardMembership(env.db)).joined).toBe(false);
  });
});

const row = (playerId: string, rank: number) => ({
  rank,
  playerId,
  pseudo: playerId,
  level: 3,
  totalXp: 200,
  avatarUrl: null,
  power: 500,
  parts: { focus: 0.5, consistency: 0.5, screen: null },
  focusSec: 3600,
  activeDays: 2,
  periodDays: 7,
  screenAvgSec: null,
});

describe('refreshLeaderboard', () => {
  const board = (entries: unknown[]) => async () => ({
    board: { period: 'week', key: '2026-11-02', metric: 'power', total: entries.length, entries },
  });

  it('caches the board, then serves it fresh, offline keeps the copy', async () => {
    const env = await setup();
    const signedOut = async () => {
      throw new AuthError('expired');
    };
    expect(
      await refreshLeaderboard(env.db, env.clock, 'week', 'power', { fetchBoard: board([row('a', 1)]), fetchMine: signedOut }),
    ).toBe('updated');
    expect((await getLeaderboardCaches(env.db))['week:power']).toMatchObject({ board: { total: 1 }, mine: null });

    expect(await refreshLeaderboard(env.db, env.clock, 'week', 'power', { fetchBoard: board([]) })).toBe('fresh');
    const offline = async () => {
      throw new AuthError('network');
    };
    expect(await refreshLeaderboard(env.db, env.clock, 'week', 'power', { force: true, fetchBoard: offline })).toBe('offline');
    expect((await getLeaderboardCaches(env.db))['week:power']?.board.entries).toHaveLength(1);
  });

  it('follows the server when the player joined or left on another device', async () => {
    const env = await setup();
    await refreshLeaderboard(env.db, env.clock, 'week', 'power', {
      fetchBoard: board([row('me', 1)]),
      fetchMine: async () => ({ me: row('me', 1), total: 1 }),
    });
    expect(await getLeaderboardMembership(env.db)).toMatchObject({ joined: true, playerId: 'me' });

    await refreshLeaderboard(env.db, env.clock, 'week', 'power', {
      force: true,
      fetchBoard: board([]),
      fetchMine: async () => ({ me: null, total: 0 }),
    });
    expect((await getLeaderboardMembership(env.db)).joined).toBe(false);
  });
});

describe('demo leaderboard', () => {
  it('ranks this device among fictional players', async () => {
    const env = await setup(null);
    await focus(env, 45);
    const { board, me } = await loadDemoLeaderboard(env.db, env.clock, 'week', 'focus', { measuresScreenTime: async () => false });
    expect(board.entries.length).toBeGreaterThan(10);
    expect(me).toMatchObject({ playerId: DEMO_ME_ID, pseudo: 'Ren', focusSec: 45 * 60 });
    const ranks = board.entries.map((entry) => entry.rank);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
  });
});
