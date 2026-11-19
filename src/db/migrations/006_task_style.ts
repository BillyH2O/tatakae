import { PRODUCT } from '../../config/product';
import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** A task gets the same color and icon choice as a habit. Existing tasks keep the default look. */
export const MIGRATION_006_TASK_STYLE: Migration = {
  version: 6,
  name: 'task-style',
  async up(tx: SqlDb) {
    await tx.exec(`ALTER TABLE tasks ADD COLUMN color TEXT NOT NULL DEFAULT '${PRODUCT.habits.defaultColor}'`);
    await tx.exec(`ALTER TABLE tasks ADD COLUMN icon TEXT NOT NULL DEFAULT '${PRODUCT.habits.defaultIcon}'`);
  },
};
