import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Each family says whether it blocks during Pomodoro focus. Additive: a flag on
 * `blocker_selections`. Before, Pomodoro blocked the main list ("default") when the global
 * `duringPomodoro` setting was on: that list keeps the flag in that case, every other family starts off.
 */
export const MIGRATION_020_BLOCKER_FAMILY_POMODORO: Migration = {
  version: 20,
  name: 'blocker-family-pomodoro',
  async up(tx: SqlDb) {
    await tx.exec(`
      ALTER TABLE blocker_selections ADD COLUMN during_pomodoro INTEGER NOT NULL DEFAULT 0 CHECK (during_pomodoro IN (0, 1));
      UPDATE blocker_selections
         SET during_pomodoro = 1
       WHERE id = 'default'
         AND EXISTS (
           SELECT 1 FROM settings
            WHERE key = 'blocker.config' AND json_extract(value_json, '$.duringPomodoro') = 1
         );
    `);
  },
};
