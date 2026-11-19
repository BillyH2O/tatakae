/** @jest-environment node */
import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { createProfile, getProfile } from '../../db/repositories';
import { appStateRepo } from '../../db/repositories/keyValue';
import { syncRepo } from '../../db/repositories/syncOutbox';
import { asLocalDate as d, localInstant } from '../../domain/time/localDate';
import { createMigratedDb } from '../../test/factories';
import { createFakeClock } from '../../test/fakeClock';
import { getLeaderboardMembership } from '../leaderboardService';
import { deleteCloudAccount } from '../sync/accountService';
import { AuthError, authClient } from '../sync/authClient';

jest.mock('../sync/authClient', () => {
  const actual = jest.requireActual('../sync/authClient');
  return { ...actual, authClient: { signOut: jest.fn(async () => undefined) } };
});
jest.mock('../leaderboard/avatarThumbnail', () => ({ avatarThumbnail: jest.fn(async () => null) }));

const NOW = localInstant(d('2026-11-05'), 9, 0);

async function setup() {
  const db = await createMigratedDb(NOW);
  await createProfile(db, { displayName: 'Ren', avatarUri: null, startLocalDate: d('2026-11-01') }, NOW);
  await db.transaction(async (tx) => {
    await syncRepo.setEnabled(tx, true, NOW);
    await appStateRepo.set(
      tx,
      APP_STATE_KEYS.leaderboard,
      { joined: true, sharePhoto: true, playerId: 'p1', lastPushAt: NOW, avatarVersion: null },
      NOW,
    );
  });
  return { db, clock: createFakeClock(NOW) };
}

beforeEach(() => jest.mocked(authClient.signOut).mockClear());

describe('deleteCloudAccount', () => {
  it('deletes on the server, then stops syncing, leaves the leaderboard and signs out; the local save stays', async () => {
    const { db, clock } = await setup();
    const deleteRemote = jest.fn(async () => undefined);

    await deleteCloudAccount(db, { deleteRemote, clock });

    expect(deleteRemote).toHaveBeenCalledTimes(1);
    expect((await syncRepo.getMeta(db)).enabled).toBe(false);
    expect(await getLeaderboardMembership(db)).toMatchObject({ joined: false, playerId: null });
    expect(authClient.signOut).toHaveBeenCalledTimes(1);
    expect(await getProfile(db)).toMatchObject({ displayName: 'Ren' });
  });

  it('changes nothing on this device when the server call fails', async () => {
    const { db, clock } = await setup();
    const deleteRemote = jest.fn(async () => {
      throw new AuthError('network');
    });

    await expect(deleteCloudAccount(db, { deleteRemote, clock })).rejects.toMatchObject({ code: 'network' });

    expect((await syncRepo.getMeta(db)).enabled).toBe(true);
    expect(await getLeaderboardMembership(db)).toMatchObject({ joined: true, playerId: 'p1' });
    expect(authClient.signOut).not.toHaveBeenCalled();
  });
});
