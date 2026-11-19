import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Screen time (Android, measured from usage access). One row per local day and app: Android keeps
 * the raw events for about a week, so each day is stored as soon as it is read. `screen_time_apps`
 * keeps the app's name, the category Android declares and the one the user picked instead.
 * Local only: these tables are not synced.
 */
export const MIGRATION_022_SCREEN_TIME: Migration = {
  version: 22,
  name: 'screen-time',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE TABLE screen_time_usage (
        day TEXT NOT NULL,
        package TEXT NOT NULL,
        ms INTEGER NOT NULL CHECK (ms >= 0),
        PRIMARY KEY (day, package)
      );
      CREATE TABLE screen_time_apps (
        package TEXT PRIMARY KEY NOT NULL,
        label TEXT NOT NULL,
        system_category TEXT NOT NULL,
        category_override TEXT,
        updated_at INTEGER NOT NULL
      );
    `);
  },
};
