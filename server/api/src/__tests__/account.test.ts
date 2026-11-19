/** @jest-environment node */
import { deleteAccount, userExists } from '../account';
import type { Queryable } from '../sync';

function recorder(rowsFor: (text: string) => Record<string, unknown>[] = () => []) {
  const calls: { text: string; params: unknown[] }[] = [];
  const db: Queryable = {
    query: async <R>(text: string, params: unknown[] = []) => {
      calls.push({ text, params });
      return { rows: rowsFor(text) as R[] };
    },
  };
  return { db, calls };
}

describe('deleteAccount', () => {
  it('deletes the synced save, the leaderboard player and the auth user, all for the caller only', async () => {
    const { db, calls } = recorder((text) =>
      text.includes('sync_records') ? [{ row_id: 'a' }, { row_id: 'b' }] : [{ id: 'u1', user_id: 'u1' }],
    );
    const result = await deleteAccount(db, 'u1');

    expect(calls.map((c) => c.text)).toEqual([
      'DELETE FROM sync_records WHERE user_id = $1 RETURNING row_id',
      'DELETE FROM leaderboard_players WHERE user_id = $1 RETURNING user_id',
      'DELETE FROM neon_auth."user" WHERE id = $1 RETURNING id',
    ]);
    expect(calls.every((c) => c.params.length === 1 && c.params[0] === 'u1')).toBe(true);
    expect(result).toEqual({ syncRecords: 2, leaderboardPlayer: true, authUser: true });
  });

  it('reports what was absent (never joined the leaderboard, never synced)', async () => {
    const { db } = recorder((text) => (text.includes('neon_auth') ? [{ id: 'u1' }] : []));
    expect(await deleteAccount(db, 'u1')).toEqual({ syncRecords: 0, leaderboardPlayer: false, authUser: true });
  });
});

describe('userExists', () => {
  it('is false once the auth user is gone', async () => {
    expect(await userExists(recorder().db, 'u1')).toBe(false);
    expect(await userExists(recorder(() => [{ '?column?': 1 }]).db, 'u1')).toBe(true);
  });
});
