/** @jest-environment node */
import type { SqlDb } from '../../db/SqlDb';
import type { RemoteChange } from '../../db/repositories/syncApply';
import { syncRepo } from '../../db/repositories/syncOutbox';
import { createMigratedDb, T0 } from '../../test/factories';
import { disableSync, enableSync, runSync, type SyncTransport } from '../sync/syncService';

/** These tests use `categories` as a plain synced table: drop the 8 fixed rows so each starts empty. */
const createSyncTestDb = async () => {
  const db = await createMigratedDb();
  await db.run('DELETE FROM categories');
  return db;
};

/** In-memory twin of `server/api` (last write wins per row, cursor on a global sequence). */
function fakeServer() {
  let seq = 0;
  const rows = new Map<string, RemoteChange & { device: string; seq: number }>();
  const transport: SyncTransport = {
    async push({ deviceId, changes }) {
      let applied = 0;
      for (const c of changes) {
        const id = `${c.table}\u0000${c.rowKey}`;
        const prev = rows.get(id);
        if (prev && prev.changedAt > c.changedAt) continue;
        rows.set(id, { table: c.table, rowKey: c.rowKey, changedAt: c.changedAt, row: c.row, device: deviceId, seq: ++seq });
        applied++;
      }
      return { applied };
    },
    async pull(since, deviceId) {
      const page = [...rows.values()].filter((r) => r.seq > since).sort((a, b) => a.seq - b.seq).slice(0, 2);
      return {
        changes: page.filter((r) => r.device !== deviceId).map(({ table, rowKey, changedAt, row }) => ({ table, rowKey, changedAt, row })),
        nextSince: page.at(-1)?.seq ?? since,
        hasMore: page.length === 2,
      };
    },
  };
  return { transport, rows };
}

const clock = { now: () => T0 };

const addCategory = (db: SqlDb, id: string, name: string) =>
  db.run(
    "INSERT INTO categories (id, name, icon, color, sort_order, created_at, updated_at) VALUES (?, ?, 'school', '#4C9BFF', 0, 1, 1)",
    [id, name],
  );

describe('syncService', () => {
  it('does nothing while sync is disabled', async () => {
    const server = fakeServer();
    const db = await createSyncTestDb();
    await addCategory(db, 'c1', 'Work');
    expect(await runSync(db, server.transport, clock)).toEqual({ pushed: 0, pulled: 0 });
    expect(server.rows.size).toBe(0);
  });

  it('moves data between two devices of the same account, across paged pulls', async () => {
    const server = fakeServer();
    const a = await createSyncTestDb();
    const b = await createSyncTestDb();
    await addCategory(a, 'c1', 'Work');
    await a.run("INSERT INTO tasks (id, title, category_id, created_at, updated_at) VALUES ('t1', 'Ship', 'c1', 1, 1)");

    await enableSync(a, server.transport, clock);
    await enableSync(b, server.transport, clock);
    expect(await b.all('SELECT id, title, category_id FROM tasks')).toEqual([{ id: 't1', title: 'Ship', category_id: 'c1' }]);

    await b.run("UPDATE tasks SET title = 'Shipped' WHERE id = 't1'");
    await runSync(b, server.transport, clock);
    await runSync(a, server.transport, clock);
    expect(await a.get('SELECT title FROM tasks')).toEqual({ title: 'Shipped' });

    await a.run("DELETE FROM tasks WHERE id = 't1'");
    await runSync(a, server.transport, clock);
    await runSync(b, server.transport, clock);
    expect(await b.get('SELECT COUNT(*) AS n FROM tasks')).toEqual({ n: 0 });
    expect(await syncRepo.pendingCount(a)).toBe(0);
    expect(await syncRepo.pendingCount(b)).toBe(0);
  });

  it('holds a running session back until it is finished', async () => {
    const server = fakeServer();
    const db = await createSyncTestDb();
    await enableSync(db, server.transport, clock);
    await db.run(
      `INSERT INTO sessions (id, source, mode, status, active_slot, started_at, created_at, updated_at)
       VALUES ('s1', 'timer', 'stopwatch', 'running', 1, 1, 1, 1)`,
    );
    await db.run("INSERT INTO session_pauses (id, session_id, started_at, ended_at) VALUES ('p1', 's1', 2, 3)");
    await runSync(db, server.transport, clock);
    expect([...server.rows.values()].map((r) => r.table)).toEqual(['wallets']);
    expect(await syncRepo.pendingCount(db)).toBe(2);

    await db.run(
      "UPDATE sessions SET status = 'completed', active_slot = NULL, ended_at = 9, focused_sec = 8, finalized_at = 9 WHERE id = 's1'",
    );
    await runSync(db, server.transport, clock);
    expect([...server.rows.values()].map((r) => r.table).sort()).toEqual(['session_pauses', 'sessions', 'wallets']);
    expect(await syncRepo.pendingCount(db)).toBe(0);
  });

  it('keeps the queue when the server cannot be reached', async () => {
    const server = fakeServer();
    const db = await createSyncTestDb();
    await enableSync(db, server.transport, clock);
    await addCategory(db, 'c1', 'Work');
    const offline: SyncTransport = { ...server.transport, push: () => Promise.reject(new Error('offline')) };
    await expect(runSync(db, offline, clock)).rejects.toThrow('offline');
    expect(await syncRepo.pendingCount(db)).toBe(1);
    await runSync(db, server.transport, clock);
    expect(await syncRepo.pendingCount(db)).toBe(0);
  });

  it('stops tracking when disabled', async () => {
    const server = fakeServer();
    const db = await createSyncTestDb();
    await enableSync(db, server.transport, clock);
    await disableSync(db, clock);
    await addCategory(db, 'c1', 'Work');
    expect(await syncRepo.pendingCount(db)).toBe(0);
  });
});
