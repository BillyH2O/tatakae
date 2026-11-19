import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** Photos shown on "My why". `uri` points to a copy in app storage; order 0 is the cover. */
export const MIGRATION_012_WHY_PHOTOS: Migration = {
  version: 12,
  name: 'why-photos',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE TABLE why_photos (
        id         TEXT    PRIMARY KEY,
        uri        TEXT    NOT NULL,
        sort_order INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);
  },
};
