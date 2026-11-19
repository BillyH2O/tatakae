import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/** Step detail body, resources and checklist items. Length caps match `PRODUCT.why` (migration 008). */
export const MIGRATION_008_WHY_STEP_DETAIL: Migration = {
  version: 8,
  name: 'why-step-detail',
  async up(tx: SqlDb) {
    await tx.exec(`
      ALTER TABLE why_steps ADD COLUMN detail TEXT NOT NULL DEFAULT '' CHECK (length(detail) <= 2000);

      CREATE TABLE why_step_resources (
        id         TEXT PRIMARY KEY,
        step_id    TEXT    NOT NULL REFERENCES why_steps(id) ON DELETE CASCADE,
        label      TEXT    NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 120),
        url        TEXT    NOT NULL CHECK (length(trim(url)) BETWEEN 1 AND 2048),
        kind       TEXT    NOT NULL CHECK (kind IN ('link', 'video', 'document', 'audio')),
        sort_order INTEGER NOT NULL
      );
      CREATE INDEX ix_why_step_resources_step ON why_step_resources(step_id, sort_order);

      CREATE TABLE why_step_subtasks (
        id         TEXT PRIMARY KEY,
        step_id    TEXT    NOT NULL REFERENCES why_steps(id) ON DELETE CASCADE,
        title      TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 80),
        done       INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
        sort_order INTEGER NOT NULL
      );
      CREATE INDEX ix_why_step_subtasks_step ON why_step_subtasks(step_id, sort_order);
    `);
  },
};
