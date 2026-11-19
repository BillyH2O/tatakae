import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Skill categories (why domains) get an icon, like quest categories, so both category pages offer
 * the same name, icon and color. Existing domains keep the generic shape icon they showed so far.
 */
export const MIGRATION_016_WHY_DOMAIN_ICON: Migration = {
  version: 16,
  name: 'why-domain-icon',
  async up(tx: SqlDb) {
    await tx.exec(
      `ALTER TABLE why_domains ADD COLUMN icon TEXT NOT NULL DEFAULT 'shape-outline' CHECK (length(trim(icon)) > 0)`,
    );
  },
};
