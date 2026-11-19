import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Domains, objectives and checklist steps for My why.
 * Name lengths match `PRODUCT.why` (30 / 80 / 80).
 */
export const MIGRATION_007_WHY_GOALS: Migration = {
  version: 7,
  name: 'why-goals',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE TABLE why_domains (
        id         TEXT PRIMARY KEY,
        name       TEXT    NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 30),
        color      TEXT    NOT NULL CHECK (length(trim(color)) > 0),
        sort_order INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX ux_why_domains_name ON why_domains(name COLLATE NOCASE);

      CREATE TABLE why_objectives (
        id         TEXT PRIMARY KEY,
        domain_id  TEXT    NOT NULL REFERENCES why_domains(id) ON DELETE CASCADE,
        title      TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 80),
        sort_order INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX ix_why_objectives_domain ON why_objectives(domain_id, sort_order);
      CREATE UNIQUE INDEX ux_why_objectives_title ON why_objectives(domain_id, title COLLATE NOCASE);

      CREATE TABLE why_steps (
        id           TEXT PRIMARY KEY,
        objective_id TEXT    NOT NULL REFERENCES why_objectives(id) ON DELETE CASCADE,
        title        TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 80),
        done         INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
        sort_order   INTEGER NOT NULL,
        created_at   INTEGER NOT NULL,
        updated_at   INTEGER NOT NULL
      );
      CREATE INDEX ix_why_steps_objective ON why_steps(objective_id, sort_order);
    `);
  },
};
