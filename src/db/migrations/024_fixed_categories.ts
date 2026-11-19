import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * The 8 fixed categories replace the ones the player made (PRODUCT_SPEC: categories). Pre-release
 * reset: references are cleared, the old rows dropped, the fixed set inserted under stable ids so
 * every device holds the same rows. From here on categories are only hidden or reordered.
 */
// Frozen copy of PRODUCT.categories.fixed at version 24 (a shipped migration never changes).
const FIXED = [
  ['health', 'Health', 'heart-pulse', '#4FD18B'],
  ['learning', 'Learning', 'school', '#4C9BFF'],
  ['work', 'Work', 'briefcase', '#F28C5B'],
  ['relationships', 'Relationships', 'account-group', '#E57AA8'],
  ['creativity', 'Creativity', 'palette', '#7C6CFF'],
  ['mind', 'Mind', 'meditation', '#38C6D9'],
  ['finances', 'Finances', 'cash', '#E2B144'],
  ['home', 'Home', 'home', '#A3B3CF'],
] as const;

export const MIGRATION_024_FIXED_CATEGORIES: Migration = {
  version: 24,
  name: 'fixed_categories',
  async up(tx: SqlDb) {
    await tx.exec(`
      UPDATE sessions SET category_id = NULL WHERE category_id IS NOT NULL;
      UPDATE habits SET category_id = NULL WHERE category_id IS NOT NULL;
      UPDATE tasks SET category_id = NULL WHERE category_id IS NOT NULL;
      DELETE FROM categories;
    `);
    const now = Date.now();
    for (const [index, [id, name, icon, color]] of FIXED.entries()) {
      await tx.run(
        `INSERT INTO categories (id, name, icon, color, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, name, icon, color, index, now, now],
      );
    }
  },
};
