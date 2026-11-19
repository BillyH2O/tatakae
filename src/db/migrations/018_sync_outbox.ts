import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Change log for the optional cloud sync. Triggers append one `sync_outbox` row per insert, update
 * or delete on the synced tables, but only while sync is enabled (an account is linked) and not
 * while remote changes are being applied. Entries are append-only: the push coalesces them per row
 * and reads the row's current state, then deletes up to the last entry it sent.
 *
 * Frozen list: device-only tables (notifications, blocker, app_state, photo files) are not synced.
 * A later synced table needs its own migration adding its triggers.
 */
const SYNCED_TABLES: readonly { table: string; key: readonly string[] }[] = [
  { table: 'profile', key: ['id'] },
  { table: 'categories', key: ['id'] },
  { table: 'tasks', key: ['id'] },
  { table: 'habits', key: ['id'] },
  { table: 'habit_occurrences', key: ['id'] },
  { table: 'sessions', key: ['id'] },
  { table: 'session_pauses', key: ['id'] },
  { table: 'session_day_segments', key: ['session_id', 'local_date'] },
  { table: 'focus_ratings', key: ['session_id'] },
  { table: 'session_corrections', key: ['id'] },
  { table: 'daily_goal_versions', key: ['id'] },
  { table: 'weekly_goal_versions', key: ['effective_from'] },
  { table: 'xp_transactions', key: ['id'] },
  { table: 'wallets', key: ['id'] },
  { table: 'wallet_transactions', key: ['id'] },
  { table: 'settings', key: ['key'] },
  { table: 'why_domains', key: ['id'] },
  { table: 'why_objectives', key: ['id'] },
  { table: 'why_steps', key: ['id'] },
  { table: 'why_step_resources', key: ['id'] },
  { table: 'why_step_subtasks', key: ['id'] },
  { table: 'journal_entries', key: ['local_date'] },
  { table: 'journal_days', key: ['local_date'] },
];

/** Epoch milliseconds, evaluated by SQLite inside the trigger. */
const NOW_MS = `CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)`;

const TRACKING = `(SELECT enabled = 1 AND applying = 0 FROM sync_meta WHERE id = 1)`;

function triggers(table: string, key: readonly string[]): string {
  const keyOf = (ref: 'NEW' | 'OLD') => `json_array(${key.map((c) => `${ref}.${c}`).join(', ')})`;
  const trigger = (event: 'INSERT' | 'UPDATE' | 'DELETE', ref: 'NEW' | 'OLD') => `
CREATE TRIGGER sync_${table}_${event.toLowerCase()} AFTER ${event} ON ${table}
WHEN ${TRACKING}
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('${table}', ${keyOf(ref)}, ${NOW_MS});
END;`;
  // An update that moves the key also removes the row under its old key.
  const keyMove = `
CREATE TRIGGER sync_${table}_rekey AFTER UPDATE ON ${table}
WHEN ${TRACKING} AND ${keyOf('OLD')} IS NOT ${keyOf('NEW')}
BEGIN
  INSERT INTO sync_outbox (table_name, row_key, changed_at) VALUES ('${table}', ${keyOf('OLD')}, ${NOW_MS});
END;`;
  return trigger('INSERT', 'NEW') + trigger('UPDATE', 'NEW') + trigger('DELETE', 'OLD') + keyMove;
}

export const MIGRATION_018_SYNC_OUTBOX: Migration = {
  version: 18,
  name: 'sync-outbox',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE TABLE sync_meta (
        id               INTEGER PRIMARY KEY CHECK (id = 1),
        enabled          INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
        applying         INTEGER NOT NULL DEFAULT 0 CHECK (applying IN (0, 1)),
        device_id        TEXT    NOT NULL,
        last_pulled_seq  INTEGER NOT NULL DEFAULT 0,
        last_synced_at   INTEGER
      );
      INSERT INTO sync_meta (id, device_id) VALUES (1, lower(hex(randomblob(16))));

      CREATE TABLE sync_outbox (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT    NOT NULL,
        row_key    TEXT    NOT NULL,
        changed_at INTEGER NOT NULL
      );
      CREATE INDEX ix_sync_outbox_row ON sync_outbox(table_name, row_key);
    `);
    for (const { table, key } of SYNCED_TABLES) {
      await tx.exec(triggers(table, key));
    }
  },
};
