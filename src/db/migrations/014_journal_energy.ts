import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** Self-rated energy of the day, 0–100. NULL until the user sets it. */
export const MIGRATION_014_JOURNAL_ENERGY: Migration = {
  version: 14,
  name: 'journal-energy',
  async up(tx: SqlDb) {
    await tx.exec(
      'ALTER TABLE journal_days ADD COLUMN energy INTEGER CHECK (energy IS NULL OR energy BETWEEN 0 AND 100)',
    );
  },
};
