import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * One reflection per local day: a mood and four short texts. Supersedes `journal_entries`
 * (kept as is, never written again); its text moves into `ideas`.
 * Length checks match `PRODUCT.journal.maxFieldLength`; moods match `JOURNAL_MOODS`.
 */
export const MIGRATION_011_JOURNAL_DAYS: Migration = {
  version: 11,
  name: 'journal-days',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE TABLE journal_days (
        local_date TEXT    PRIMARY KEY,
        mood       TEXT    CHECK (mood IS NULL OR mood IN ('awful', 'bad', 'okay', 'good', 'great')),
        ideas      TEXT    NOT NULL DEFAULT '' CHECK (length(ideas) <= 4000),
        went_well  TEXT    NOT NULL DEFAULT '' CHECK (length(went_well) <= 4000),
        went_badly TEXT    NOT NULL DEFAULT '' CHECK (length(went_badly) <= 4000),
        to_improve TEXT    NOT NULL DEFAULT '' CHECK (length(to_improve) <= 4000),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      INSERT INTO journal_days (local_date, ideas, created_at, updated_at)
        SELECT local_date, body, created_at, updated_at FROM journal_entries;
    `);
  },
};
