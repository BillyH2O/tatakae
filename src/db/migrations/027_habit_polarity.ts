import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * A habit is either one to build (`build`) or one to quit, like an addiction (`quit`).
 * Additive: existing habits stay `build`.
 */
export const MIGRATION_027_HABIT_POLARITY: Migration = {
  version: 27,
  name: 'habit-polarity',
  async up(tx: SqlDb) {
    await tx.exec(
      `ALTER TABLE habits ADD COLUMN polarity TEXT NOT NULL DEFAULT 'build' CHECK (polarity IN ('build', 'quit'));`,
    );
  },
};
