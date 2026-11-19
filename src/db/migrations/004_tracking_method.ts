import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Tracking method chosen when a quest is created. Existing quests stay a yes/no check.
 * Values are validated by the domain, not by SQL.
 */
export const MIGRATION_004_TRACKING_METHOD: Migration = {
  version: 4,
  name: 'tracking-method',
  async up(tx: SqlDb) {
    await tx.exec("ALTER TABLE habits ADD COLUMN tracking_method TEXT NOT NULL DEFAULT 'yes_no'");
    await tx.exec('ALTER TABLE habits ADD COLUMN tracking_target INTEGER NOT NULL DEFAULT 1');
    await tx.exec("ALTER TABLE habits ADD COLUMN tracking_unit TEXT NOT NULL DEFAULT ''");
    await tx.exec("ALTER TABLE tasks ADD COLUMN tracking_method TEXT NOT NULL DEFAULT 'yes_no'");
    await tx.exec('ALTER TABLE tasks ADD COLUMN tracking_target INTEGER NOT NULL DEFAULT 1');
    await tx.exec("ALTER TABLE tasks ADD COLUMN tracking_unit TEXT NOT NULL DEFAULT ''");
  },
};
