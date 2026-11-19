import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** Main theme of a journal day. NULL until chosen; values match `JOURNAL_THEMES`. */
export const MIGRATION_015_JOURNAL_THEME: Migration = {
  version: 15,
  name: 'journal-theme',
  async up(tx: SqlDb) {
    await tx.exec(
      `ALTER TABLE journal_days ADD COLUMN main_theme TEXT CHECK (
        main_theme IS NULL
        OR main_theme IN ('progress', 'gratitude', 'challenge', 'learning', 'wellbeing', 'relationships')
      )`,
    );
  },
};
