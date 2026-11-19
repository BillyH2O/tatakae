import type { SqlDb, SqlParam } from '../SqlDb';

/**
 * Tables the 018 triggers track, with their primary key columns in `row_key` order. Must match
 * `018_sync_outbox.ts` (checked by tests); a new synced table needs a migration adding triggers.
 */
export const SYNCED_TABLES: Readonly<Record<string, readonly string[]>> = {
  profile: ['id'],
  categories: ['id'],
  tasks: ['id'],
  habits: ['id'],
  habit_occurrences: ['id'],
  sessions: ['id'],
  session_pauses: ['id'],
  session_day_segments: ['session_id', 'local_date'],
  focus_ratings: ['session_id'],
  session_corrections: ['id'],
  daily_goal_versions: ['id'],
  weekly_goal_versions: ['effective_from'],
  xp_transactions: ['id'],
  wallets: ['id'],
  wallet_transactions: ['id'],
  settings: ['key'],
  why_domains: ['id'],
  why_objectives: ['id'],
  why_steps: ['id'],
  why_step_resources: ['id'],
  why_step_subtasks: ['id'],
  journal_entries: ['local_date'],
  journal_days: ['local_date'],
};

export interface SyncMeta {
  enabled: boolean;
  deviceId: string;
  lastPulledSeq: number;
  lastSyncedAt: number | null;
}

/** One row to push: its current content, or `null` when it no longer exists locally. */
export interface OutboxChange {
  table: string;
  /** JSON array of the primary key values (`["id"]`, `["session", "2026-11-02"]`). */
  rowKey: string;
  changedAt: number;
  row: Record<string, unknown> | null;
}

export interface OutboxBatch {
  /** Pass to `ackOutbox` once the server stored the batch. */
  lastId: number;
  changes: OutboxChange[];
}

export const syncRepo = {
  async getMeta(db: SqlDb): Promise<SyncMeta> {
    const row = await db.get<{
      enabled: number;
      device_id: string;
      last_pulled_seq: number;
      last_synced_at: number | null;
    }>('SELECT enabled, device_id, last_pulled_seq, last_synced_at FROM sync_meta WHERE id = 1');
    if (!row) throw new Error('sync_meta row missing');
    return {
      enabled: row.enabled === 1,
      deviceId: row.device_id,
      lastPulledSeq: row.last_pulled_seq,
      lastSyncedAt: row.last_synced_at,
    };
  },

  /**
   * Turns tracking on and queues every existing synced row, so the first push uploads the whole
   * local history. Turning it off drops the queue. Run inside a transaction.
   */
  async setEnabled(tx: SqlDb, enabled: boolean, now: number): Promise<void> {
    await tx.run('UPDATE sync_meta SET enabled = ? WHERE id = 1', [enabled ? 1 : 0]);
    await tx.run('DELETE FROM sync_outbox');
    if (!enabled) {
      await tx.run('UPDATE sync_meta SET last_pulled_seq = 0, last_synced_at = NULL WHERE id = 1');
      return;
    }
    for (const [table, key] of Object.entries(SYNCED_TABLES)) {
      await tx.run(
        `INSERT INTO sync_outbox (table_name, row_key, changed_at)
         SELECT ?, json_array(${key.join(', ')}), ? FROM ${table}`,
        [table, now],
      );
    }
  },

  /**
   * The oldest pending changes, coalesced to one per row (at most `limit` outbox entries read,
   * none after `maxId`).
   */
  async readOutbox(db: SqlDb, limit: number, maxId = Number.MAX_SAFE_INTEGER): Promise<OutboxBatch> {
    const entries = await db.all<{ id: number; table_name: string; row_key: string; changed_at: number }>(
      'SELECT id, table_name, row_key, changed_at FROM sync_outbox WHERE id <= ? ORDER BY id LIMIT ?',
      [maxId, limit],
    );
    const latest = new Map<string, { table: string; rowKey: string; changedAt: number }>();
    for (const e of entries) {
      const id = `${e.table_name}\u0000${e.row_key}`;
      latest.delete(id); // keep insertion order = order of the last change
      latest.set(id, { table: e.table_name, rowKey: e.row_key, changedAt: e.changed_at });
    }
    const changes: OutboxChange[] = [];
    for (const change of latest.values()) {
      changes.push({ ...change, row: await readRow(db, change.table, change.rowKey) });
    }
    return { lastId: entries[entries.length - 1]?.id ?? 0, changes };
  },

  /** Drops the entries a push covered; later changes to the same rows stay queued. */
  async ackOutbox(db: SqlDb, lastId: number): Promise<void> {
    await db.run('DELETE FROM sync_outbox WHERE id <= ?', [lastId]);
  },

  /** Id of the newest outbox entry (0 when empty). */
  async lastOutboxId(db: SqlDb): Promise<number> {
    const row = await db.get<{ id: number | null }>('SELECT MAX(id) AS id FROM sync_outbox');
    return row?.id ?? 0;
  },

  /** Queues changes again (held back from a push), behind everything already queued. */
  async requeue(db: SqlDb, changes: readonly Pick<OutboxChange, 'table' | 'rowKey' | 'changedAt'>[]): Promise<void> {
    for (const c of changes) {
      await db.run('INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES (?, ?, ?)', [
        c.table,
        c.rowKey,
        c.changedAt,
      ]);
    }
  },

  async pendingCount(db: SqlDb): Promise<number> {
    const row = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM sync_outbox');
    return row?.n ?? 0;
  },

  async setPulled(db: SqlDb, lastPulledSeq: number, now: number): Promise<void> {
    await db.run('UPDATE sync_meta SET last_pulled_seq = ?, last_synced_at = ? WHERE id = 1', [
      lastPulledSeq,
      now,
    ]);
  },

  /**
   * Runs `fn` with tracking muted so rows written from the server are not queued back. Every write
   * must go through the `tx` argument; the flag is reset even when `fn` throws.
   */
  async applyingRemote<T>(db: SqlDb, fn: (tx: SqlDb) => Promise<T>): Promise<T> {
    return db.transaction(async (tx) => {
      await tx.run('UPDATE sync_meta SET applying = 1 WHERE id = 1');
      try {
        return await fn(tx);
      } finally {
        await tx.run('UPDATE sync_meta SET applying = 0 WHERE id = 1');
      }
    });
  },
};

async function readRow(db: SqlDb, table: string, rowKey: string): Promise<Record<string, unknown> | null> {
  const key = SYNCED_TABLES[table];
  if (!key) throw new Error(`not a synced table: ${table}`);
  const values = JSON.parse(rowKey) as SqlParam[];
  const where = key.map((c) => `${c} = ?`).join(' AND ');
  return db.get<Record<string, unknown>>(`SELECT * FROM ${table} WHERE ${where}`, values);
}
