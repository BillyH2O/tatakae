import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Each seal (blocker family) can carry an icon shown on its card in place of the gate art.
 * Additive: a nullable column on `blocker_selections`; null keeps the default seal icon.
 */
export const MIGRATION_026_BLOCKER_FAMILY_ICON: Migration = {
  version: 26,
  name: 'blocker-family-icon',
  async up(tx: SqlDb) {
    await tx.exec(`ALTER TABLE blocker_selections ADD COLUMN icon TEXT;`);
  },
};
