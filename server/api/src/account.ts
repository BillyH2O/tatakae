// Account deletion (App Store 5.1.1(v), Google Play account deletion policy). Everything the cloud
// holds for a user goes in one transaction: the synced save, the leaderboard player (its stats
// cascade, the photo is a column of the row), then the Neon Auth user, whose sessions and linked
// OAuth accounts cascade in the `neon_auth` schema. Admin-made event quests and campaigns are not
// personal data and stay.
import type { Queryable } from './sync';

export interface DeletedAccount {
  syncRecords: number;
  leaderboardPlayer: boolean;
  authUser: boolean;
}

/** Same lock as `/sync/push` and `PUT /me/leaderboard`, so neither can write during the deletion. */
export const userLockSql = 'SELECT pg_advisory_xact_lock(hashtext($1))';

/** Deletes every cloud row of `userId`. Run inside a transaction holding `userLockSql`. */
export async function deleteAccount(db: Queryable, userId: string): Promise<DeletedAccount> {
  const sync = await db.query('DELETE FROM sync_records WHERE user_id = $1 RETURNING row_id', [userId]);
  const player = await db.query('DELETE FROM leaderboard_players WHERE user_id = $1 RETURNING user_id', [userId]);
  const auth = await db.query('DELETE FROM neon_auth."user" WHERE id = $1 RETURNING id', [userId]);
  return { syncRecords: sync.rows.length, leaderboardPlayer: player.rows.length > 0, authUser: auth.rows.length > 0 };
}

/**
 * False once the account is deleted. A JWT stays valid up to 15 minutes after that, so the writing
 * routes check this under the user lock instead of recreating rows for a deleted user.
 */
export async function userExists(db: Queryable, userId: string): Promise<boolean> {
  const { rows } = await db.query('SELECT 1 FROM neon_auth."user" WHERE id = $1', [userId]);
  return rows.length > 0;
}
