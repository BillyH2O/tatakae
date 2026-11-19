import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * App Blocker families: a family is a named app selection the user manages as a whole (its apps,
 * its own schedules, its daily limit, and "block now"). Additive: a flag on `blocker_selections`.
 *
 * Existing data becomes families: the main list ("default", used by Pomodoro) and every selection a
 * schedule owns, named after that schedule. Selections made only for a single-app limit stay
 * internal.
 */
export const MIGRATION_019_BLOCKER_FAMILIES: Migration = {
  version: 19,
  name: 'blocker-families',
  async up(tx: SqlDb) {
    await tx.exec(`
      ALTER TABLE blocker_selections ADD COLUMN is_family INTEGER NOT NULL DEFAULT 0 CHECK (is_family IN (0, 1));
      UPDATE blocker_selections SET is_family = 1 WHERE id = 'default';
      UPDATE blocker_selections
         SET is_family = 1,
             name = COALESCE(
               (SELECT s.name FROM blocker_schedules s WHERE s.selection_id = blocker_selections.id ORDER BY s.created_at LIMIT 1),
               name)
       WHERE id <> 'default' AND id IN (SELECT selection_id FROM blocker_schedules);
    `);
  },
};
