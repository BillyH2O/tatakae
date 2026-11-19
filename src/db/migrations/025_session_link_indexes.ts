import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Sessions are looked up by the habit occurrence they belong to (a habit's focus, "is this
 * occurrence linked"): without this, each lookup reads the whole sessions table. Additive only.
 */
export const MIGRATION_025_SESSION_LINK_INDEXES: Migration = {
  version: 25,
  name: 'session_link_indexes',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE INDEX IF NOT EXISTS ix_sessions_occurrence ON sessions(habit_occurrence_id)
        WHERE habit_occurrence_id IS NOT NULL;
    `);
  },
};
