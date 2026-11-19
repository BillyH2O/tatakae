import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Habits and tasks get an optional background image, like objectives (017): an app library key
 * (`lib:…`) or a copy of a picked photo in app storage. Null keeps the wallpaper picked from the id.
 */
export const MIGRATION_021_QUEST_IMAGE: Migration = {
  version: 21,
  name: 'quest-image',
  async up(tx: SqlDb) {
    await tx.exec(`ALTER TABLE habits ADD COLUMN image TEXT`);
    await tx.exec(`ALTER TABLE tasks ADD COLUMN image TEXT`);
  },
};
