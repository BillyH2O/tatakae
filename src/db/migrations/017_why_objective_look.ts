import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Objectives get their own optional icon, color and image. Null keeps what they showed so far: the
 * flag, the skill category's color and a wallpaper picked from the objective id. `image` is either
 * an app library key (`lib:…`) or a copy of a picked photo in app storage.
 */
export const MIGRATION_017_WHY_OBJECTIVE_LOOK: Migration = {
  version: 17,
  name: 'why-objective-look',
  async up(tx: SqlDb) {
    await tx.exec(`ALTER TABLE why_objectives ADD COLUMN icon TEXT`);
    await tx.exec(`ALTER TABLE why_objectives ADD COLUMN color TEXT`);
    await tx.exec(`ALTER TABLE why_objectives ADD COLUMN image TEXT`);
  },
};
