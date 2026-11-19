/** @jest-environment node */
import type { SqlDb } from '../SqlDb';
import { SYNCED_TABLES, syncRepo } from '../repositories/syncOutbox';
import { createMigratedDb, T0 } from '../../test/factories';

/** These tests use `categories` as a plain synced table: drop the 8 fixed rows so each starts empty. */
const createSyncTestDb = async () => {
  const db = await createMigratedDb();
  await db.run('DELETE FROM categories');
  return db;
};

const insertCategory = (db: SqlDb, id: string, name: string) =>
  db.run(
    'INSERT INTO categories (id, name, icon, color, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, 0, 1, 1)',
    [id, name, 'school', '#4C9BFF'],
  );

describe('sync outbox', () => {
  it('has insert, update, delete and rekey triggers for exactly the synced tables', async () => {
    const db = await createSyncTestDb();
    const rows = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'sync_%' ORDER BY name",
    );
    const expected = Object.keys(SYNCED_TABLES)
      .flatMap((t) => ['insert', 'update', 'delete', 'rekey'].map((e) => `sync_${t}_${e}`))
      .sort();
    expect(rows.map((r) => r.name)).toEqual(expected);
  });

  it('gives each device a random id and starts disabled', async () => {
    const a = await syncRepo.getMeta(await createSyncTestDb());
    const b = await syncRepo.getMeta(await createSyncTestDb());
    expect(a.enabled).toBe(false);
    expect(a.deviceId).toMatch(/^[0-9a-f]{32}$/);
    expect(a.deviceId).not.toBe(b.deviceId);
  });

  it('records nothing while sync is disabled', async () => {
    const db = await createSyncTestDb();
    await insertCategory(db, 'c1', 'Work');
    expect(await syncRepo.pendingCount(db)).toBe(0);
  });

  it('queues existing rows when enabled, then coalesces later changes per row', async () => {
    const db = await createSyncTestDb();
    await insertCategory(db, 'c1', 'Work');
    await db.transaction((tx) => syncRepo.setEnabled(tx, true, T0));

    await insertCategory(db, 'c2', 'Sport');
    await db.run("UPDATE categories SET name = 'Deep work' WHERE id = 'c1'");
    await db.run("DELETE FROM categories WHERE id = 'c2'");

    const batch = await syncRepo.readOutbox(db, 100);
    // Ordered by each row's last change: c1 renamed, then c2 deleted.
    expect(batch.changes.map((c) => [c.table, c.rowKey, c.row?.name ?? null])).toEqual([
      ['wallets', '["wallet-crystal"]', null],
      ['categories', '["c1"]', 'Deep work'],
      ['categories', '["c2"]', null],
    ]);
    expect(batch.changes[0]?.row).toMatchObject({ currency: 'crystal' });
    expect(batch.changes[1]?.changedAt).toBeGreaterThan(T0);
  });

  it('acks only what was read: a change made during the push stays queued', async () => {
    const db = await createSyncTestDb();
    await db.transaction((tx) => syncRepo.setEnabled(tx, true, T0));
    await insertCategory(db, 'c1', 'Work');
    const batch = await syncRepo.readOutbox(db, 100);
    await db.run("UPDATE categories SET name = 'Deep work' WHERE id = 'c1'");
    await syncRepo.ackOutbox(db, batch.lastId);

    const next = await syncRepo.readOutbox(db, 100);
    expect(next.changes.map((c) => [c.rowKey, c.row?.name])).toEqual([['["c1"]', 'Deep work']]);
  });

  it('uses the composite key and logs cascaded deletes', async () => {
    const db = await createSyncTestDb();
    await db.run(
      `INSERT INTO sessions (id, source, status, started_at, ended_at, focused_sec, finalized_at, created_at, updated_at)
       VALUES ('s1', 'manual', 'completed', 1, 2, 60, 2, 1, 1)`,
    );
    await db.run("INSERT INTO session_day_segments (session_id, local_date, focused_sec) VALUES ('s1', '2026-10-22', 60)");
    await db.transaction((tx) => syncRepo.setEnabled(tx, true, T0));
    await syncRepo.ackOutbox(db, (await syncRepo.readOutbox(db, 1000)).lastId);

    await db.run("DELETE FROM sessions WHERE id = 's1'");
    const batch = await syncRepo.readOutbox(db, 100);
    expect(batch.changes.map((c) => [c.table, c.rowKey, c.row])).toEqual(
      expect.arrayContaining([
        ['sessions', '["s1"]', null],
        ['session_day_segments', '["s1","2026-10-22"]', null],
      ]),
    );
  });

  it('logs both keys when a primary key changes', async () => {
    const db = await createSyncTestDb();
    await db.transaction((tx) => syncRepo.setEnabled(tx, true, T0));
    await db.run("INSERT INTO settings (key, value_json, updated_at) VALUES ('a', '1', 1)");
    await syncRepo.ackOutbox(db, (await syncRepo.readOutbox(db, 1000)).lastId);

    await db.run("UPDATE settings SET key = 'b' WHERE key = 'a'");
    const batch = await syncRepo.readOutbox(db, 100);
    expect(batch.changes.map((c) => [c.rowKey, c.row?.value_json ?? null]).sort()).toEqual([
      ['["a"]', null],
      ['["b"]', '1'],
    ]);
  });

  it('does not queue rows written while applying remote changes', async () => {
    const db = await createSyncTestDb();
    await db.transaction((tx) => syncRepo.setEnabled(tx, true, T0));
    await syncRepo.ackOutbox(db, (await syncRepo.readOutbox(db, 1000)).lastId);

    await syncRepo.applyingRemote(db, (tx) => insertCategory(tx, 'c1', 'Work'));
    expect(await syncRepo.pendingCount(db)).toBe(0);
    await insertCategory(db, 'c2', 'Sport');
    expect(await syncRepo.pendingCount(db)).toBe(1);
  });

  it('disabling drops the queue and the pull cursor', async () => {
    const db = await createSyncTestDb();
    await db.transaction((tx) => syncRepo.setEnabled(tx, true, T0));
    await syncRepo.setPulled(db, 42, T0);
    await db.transaction((tx) => syncRepo.setEnabled(tx, false, T0));
    expect(await syncRepo.pendingCount(db)).toBe(0);
    expect(await syncRepo.getMeta(db)).toMatchObject({ enabled: false, lastPulledSeq: 0, lastSyncedAt: null });
  });
});
