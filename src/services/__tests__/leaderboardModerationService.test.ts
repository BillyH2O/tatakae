/** @jest-environment node */
import { createProfile } from '../../db/repositories';
import { asLocalDate as d, localInstant } from '../../domain/time/localDate';
import { createMigratedDb } from '../../test/factories';
import { createFakeClock } from '../../test/fakeClock';
import {
  blockPlayer,
  getBlockedPlayers,
  joinRefusal,
  reportPlayer,
  unblockPlayer,
} from '../leaderboardModerationService';
import { EventQuestApiError } from '../questBoard/eventQuestApi';
import { AuthError } from '../sync/authClient';

const NOW = localInstant(d('2026-11-05'), 9, 0);

async function setup() {
  const db = await createMigratedDb(NOW);
  await createProfile(db, { displayName: 'Ren', avatarUri: null, startLocalDate: d('2026-11-01') }, NOW);
  return { db, clock: createFakeClock(NOW) };
}

describe('blocking', () => {
  it('stores blocks on this phone and removes them', async () => {
    const { db, clock } = await setup();
    await blockPlayer(db, clock, { playerId: 'p1', pseudo: 'Rude' });
    clock.advance(1000);
    await blockPlayer(db, clock, { playerId: 'p2', pseudo: 'Spam' });
    expect((await getBlockedPlayers(db)).map((p) => p.playerId)).toEqual(['p2', 'p1']);

    await unblockPlayer(db, clock, 'p1');
    expect(await getBlockedPlayers(db)).toEqual([{ playerId: 'p2', pseudo: 'Spam', blockedAt: NOW + 1000 }]);
  });
});

describe('reportPlayer', () => {
  it('sends the reason and the cleaned note, signed when a session exists', async () => {
    const post = jest.fn(async () => undefined);
    expect(await reportPlayer('p1', 'photo', '  nudity ', { post, hasSession: async () => true })).toBe('sent');
    expect(post).toHaveBeenCalledWith({ playerId: 'p1', reason: 'photo', note: 'nudity' }, true);

    await reportPlayer('p1', 'name', '', { post, hasSession: async () => false });
    expect(post).toHaveBeenLastCalledWith({ playerId: 'p1', reason: 'name', note: null }, false);
  });

  it('turns failures into outcomes, never throws', async () => {
    const fail = (error: unknown) => ({ post: async () => Promise.reject(error), hasSession: async () => false });
    expect(await reportPlayer('p1', 'name', '', fail(new AuthError('network')))).toBe('offline');
    expect(await reportPlayer('p1', 'name', '', fail(new EventQuestApiError('too_soon')))).toBe('too_soon');
    expect(await reportPlayer('p1', 'name', '', fail(new EventQuestApiError('not_found')))).toBe('gone');
    expect(await reportPlayer('p1', 'name', '', fail(new Error('boom')))).toBe('failed');
  });
});

describe('joinRefusal', () => {
  it('names the refusals the player can act on', () => {
    expect(joinRefusal(new EventQuestApiError('invalid', 'pseudo_rejected'))).toBe('pseudo_rejected');
    expect(joinRefusal(new EventQuestApiError('forbidden'))).toBe('banned');
    expect(joinRefusal(new EventQuestApiError('invalid', 'invalid stats'))).toBeNull();
    expect(joinRefusal(new AuthError('network'))).toBeNull();
  });
});
