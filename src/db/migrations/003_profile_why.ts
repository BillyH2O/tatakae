import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** Short slogan and longer "why" text on the profile, shown on Home. */
export const MIGRATION_003_PROFILE_WHY: Migration = {
  version: 3,
  name: 'profile-why',
  async up(tx: SqlDb) {
    await tx.exec("ALTER TABLE profile ADD COLUMN why_slogan TEXT NOT NULL DEFAULT ''");
    await tx.exec("ALTER TABLE profile ADD COLUMN why_detail TEXT NOT NULL DEFAULT ''");
  },
};
