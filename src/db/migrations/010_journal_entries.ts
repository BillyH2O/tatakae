import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** One written impression per local day. The length check matches `PRODUCT.journal.maxBodyLength`. */
export const MIGRATION_010_JOURNAL_ENTRIES: Migration = {
  version: 10,
  name: 'journal-entries',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE TABLE journal_entries (
        local_date TEXT    PRIMARY KEY,
        body       TEXT    NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
  },
};
