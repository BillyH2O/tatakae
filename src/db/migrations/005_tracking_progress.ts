import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** Units already logged toward a quest's tracking target. Existing rows start at zero. */
export const MIGRATION_005_TRACKING_PROGRESS: Migration = {
  version: 5,
  name: 'tracking-progress',
  async up(tx: SqlDb) {
    await tx.exec('ALTER TABLE tasks ADD COLUMN progress INTEGER NOT NULL DEFAULT 0');
    await tx.exec('ALTER TABLE habit_occurrences ADD COLUMN progress INTEGER NOT NULL DEFAULT 0');
    await tx.exec('ALTER TABLE sessions ADD COLUMN quest_progress_applied INTEGER NOT NULL DEFAULT 0');
  },
};
