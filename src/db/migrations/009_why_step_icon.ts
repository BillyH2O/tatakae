import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** Optional icon name for a roadmap step. */
export const MIGRATION_009_WHY_STEP_ICON: Migration = {
  version: 9,
  name: 'why-step-icon',
  async up(tx: SqlDb) {
    await tx.exec(`
      ALTER TABLE why_steps ADD COLUMN icon TEXT NOT NULL DEFAULT '' CHECK (length(icon) <= 60);
    `);
  },
};
