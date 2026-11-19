/** @jest-environment node */
import type { SqlDb } from '../SqlDb';
import { applyRemoteChanges, NATURAL_KEYS, type RemoteChange } from '../repositories/syncApply';
import { SYNCED_TABLES, syncRepo } from '../repositories/syncOutbox';
import { createMigratedDb, T0 } from '../../test/factories';

/** These tests use `categories` as a plain synced table: drop the 8 fixed rows so each starts empty. */
const createSyncTestDb = async () => {
  const db = await createMigratedDb();
  await db.run('DELETE FROM categories');
  return db;
};

async function syncedDb() {
  const db = await createSyncTestDb();
  await db.transaction((tx) => syncRepo.setEnabled(tx, true, T0));
  await syncRepo.ackOutbox(db, (await syncRepo.readOutbox(db, 1000)).lastId);
  return db;
}

const pending = async (db: SqlDb) =>
  (await syncRepo.readOutbox(db, 1000)).changes.map((c) => [c.table, c.rowKey, c.row === null ? 'deleted' : 'row']);

const category = (id: string, name: string, updatedAt = 1): RemoteChange => ({
  table: 'categories',
  rowKey: JSON.stringify([id]),
  changedAt: T0 + updatedAt,
  row: { id, name, icon: 'school', color: '#4C9BFF', sort_order: 0, archived_at: null, created_at: 1, updated_at: updatedAt },
});

const habit = (id: string): RemoteChange => ({
  table: 'habits',
  rowKey: JSON.stringify([id]),
  changedAt: T0,
  row: { id, title: 'Read', weekdays_mask: 127, start_local_date: '2026-10-22', created_at: 1, updated_at: 1 },
});

const occurrence = (id: string, status: 'pending' | 'done', updatedAt: number): RemoteChange => ({
  table: 'habit_occurrences',
  rowKey: JSON.stringify([id]),
  changedAt: T0 + updatedAt,
  row: {
    id,
    habit_id: 'h1',
    local_date: '2026-10-22',
    status,
    completed_at: status === 'done' ? updatedAt : null,
    created_at: 1,
    updated_at: updatedAt,
  },
});

describe('applyRemoteChanges', () => {
  it('writes and deletes remote rows without queueing them back', async () => {
    const db = await syncedDb();
    await applyRemoteChanges(db, [category('c1', 'Work'), category('c2', 'Sport')]);
    await applyRemoteChanges(db, [{ table: 'categories', rowKey: '["c2"]', changedAt: T0 + 5, row: null }]);
    expect(await db.all('SELECT id, name FROM categories')).toEqual([{ id: 'c1', name: 'Work' }]);
    expect(await syncRepo.pendingCount(db)).toBe(0);
    expect((await syncRepo.getMeta(db)).enabled).toBe(true);
  });

  it('accepts a child before its parent in the same batch', async () => {
    const db = await syncedDb();
    await applyRemoteChanges(db, [occurrence('o1', 'done', 5), habit('h1')]);
    expect(await db.get('SELECT status FROM habit_occurrences')).toEqual({ status: 'done' });
  });

  it('keeps a newer local change that is still waiting to be pushed', async () => {
    const db = await syncedDb();
    await applyRemoteChanges(db, [category('c1', 'Work')]);
    await db.run("UPDATE categories SET name = 'Mine' WHERE id = 'c1'");
    await applyRemoteChanges(db, [category('c1', 'Theirs', -1000)]);
    expect(await db.get('SELECT name FROM categories')).toEqual({ name: 'Mine' });
  });

  it('ignores columns this app version does not know', async () => {
    const db = await syncedDb();
    const change = category('c1', 'Work');
    await applyRemoteChanges(db, [{ ...change, row: { ...change.row, future_column: 'x' } }]);
    expect(await db.get('SELECT name FROM categories')).toEqual({ name: 'Work' });
  });

  it('folds a local duplicate into the remote row and moves its references', async () => {
    const db = await syncedDb();
    await applyRemoteChanges(db, [habit('h1')]);
    await db.run(
      "INSERT INTO habit_occurrences (id, habit_id, local_date, status, created_at, updated_at) VALUES ('local', 'h1', '2026-10-22', 'pending', 1, 1)",
    );
    await db.run(
      `INSERT INTO sessions (id, source, status, started_at, ended_at, focused_sec, finalized_at, habit_occurrence_id, created_at, updated_at)
       VALUES ('s1', 'manual', 'completed', 1, 2, 60, 2, 'local', 1, 1)`,
    );
    await syncRepo.ackOutbox(db, (await syncRepo.readOutbox(db, 1000)).lastId);

    await applyRemoteChanges(db, [occurrence('remote', 'done', 5)]);
    expect(await db.all('SELECT id, status FROM habit_occurrences')).toEqual([{ id: 'remote', status: 'done' }]);
    expect(await db.get('SELECT habit_occurrence_id FROM sessions')).toEqual({ habit_occurrence_id: 'remote' });
    expect((await pending(db)).sort()).toEqual([
      ['habit_occurrences', '["local"]', 'deleted'],
      ['sessions', '["s1"]', 'row'],
    ]);
  });

  it('keeps the local content of a duplicate edited more recently, under the remote id', async () => {
    const db = await syncedDb();
    await applyRemoteChanges(db, [habit('h1')]);
    await db.run(
      "INSERT INTO habit_occurrences (id, habit_id, local_date, status, completed_at, created_at, updated_at) VALUES ('local', 'h1', '2026-10-22', 'done', 9, 1, 9)",
    );
    await syncRepo.ackOutbox(db, (await syncRepo.readOutbox(db, 1000)).lastId);

    await applyRemoteChanges(db, [occurrence('remote', 'pending', 5)]);
    expect(await db.all('SELECT id, status FROM habit_occurrences')).toEqual([{ id: 'remote', status: 'done' }]);
    expect((await pending(db)).sort()).toEqual([
      ['habit_occurrences', '["local"]', 'deleted'],
      ['habit_occurrences', '["remote"]', 'row'],
    ]);
  });

  it('clears links to a parent deleted on another device, and queues the fix', async () => {
    const db = await syncedDb();
    await applyRemoteChanges(db, [category('c1', 'Work')]);
    await db.run("INSERT INTO tasks (id, title, category_id, created_at, updated_at) VALUES ('t1', 'Ship', 'c1', 1, 1)");
    await syncRepo.ackOutbox(db, (await syncRepo.readOutbox(db, 1000)).lastId);

    await applyRemoteChanges(db, [{ table: 'categories', rowKey: '["c1"]', changedAt: T0 + 5, row: null }]);
    expect(await db.get('SELECT category_id FROM tasks')).toEqual({ category_id: null });
    expect(await pending(db)).toEqual([['tasks', '["t1"]', 'row']]);
  });

  it('never imports a session still running on another device', async () => {
    const db = await syncedDb();
    await applyRemoteChanges(db, [
      {
        table: 'sessions',
        rowKey: '["s1"]',
        changedAt: T0,
        row: { id: 's1', source: 'timer', mode: 'stopwatch', status: 'running', active_slot: 1, started_at: 1, created_at: 1, updated_at: 1 },
      },
    ]);
    expect(await db.get('SELECT COUNT(*) AS n FROM sessions')).toEqual({ n: 0 });
  });

  it('covers every unique constraint of the synced tables', async () => {
    const db = await createSyncTestDb();
    const missing: string[] = [];
    for (const table of Object.keys(SYNCED_TABLES)) {
      const indexes = await db.all<{ name: string; unique: number; origin: string }>(`PRAGMA index_list(${table})`);
      for (const index of indexes) {
        if (!index.unique || index.origin === 'pk') continue;
        const cols = (await db.all<{ name: string }>(`PRAGMA index_info(${index.name})`)).map((c) => c.name);
        // Only running sessions hold these (an active slot, an open pause), and they are never synced.
        if (table === 'sessions' && cols.join() === 'active_slot') continue;
        if (table === 'session_pauses' && cols.join() === 'session_id') continue;
        if (!NATURAL_KEYS[table]?.some((k) => k.columns.join() === cols.join())) missing.push(`${table}(${cols.join()})`);
      }
    }
    expect(missing).toEqual([]);
  });
});
