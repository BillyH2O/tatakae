import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * App Blocker (ARCHITECTURE.md §7): app selections, manual blocking sessions, recurring schedules
 * and daily usage limits. Pomodoro-owned blocking keeps using `sessions.blocking_requested` and
 * `blocking_events` from migration 001. Preferences live in `settings` (`blocker.config`).
 */
export const MIGRATION_013_APP_BLOCKER: Migration = {
  version: 13,
  name: 'app-blocker',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE TABLE blocker_selections (
        id             TEXT    PRIMARY KEY,
        name           TEXT    NOT NULL,
        packages_json  TEXT    NOT NULL DEFAULT '[]',
        app_count      INTEGER NOT NULL DEFAULT 0 CHECK (app_count >= 0),
        category_count INTEGER NOT NULL DEFAULT 0 CHECK (category_count >= 0),
        domain_count   INTEGER NOT NULL DEFAULT 0 CHECK (domain_count >= 0),
        created_at     INTEGER NOT NULL,
        updated_at     INTEGER NOT NULL
      );

      CREATE TABLE blocker_sessions (
        id               TEXT    PRIMARY KEY,
        selection_id     TEXT    NOT NULL REFERENCES blocker_selections(id),
        status           TEXT    NOT NULL CHECK (status IN ('active', 'completed', 'ended_early', 'failed')),
        active_slot      INTEGER CHECK (active_slot = 1),
        started_at       INTEGER NOT NULL,
        planned_end_at   INTEGER NOT NULL,
        ended_at         INTEGER,
        app_count        INTEGER NOT NULL CHECK (app_count >= 0),
        native_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (native_confirmed IN (0, 1)),
        failure_detail   TEXT,
        created_at       INTEGER NOT NULL,
        updated_at       INTEGER NOT NULL,
        CHECK ((status = 'active') = (active_slot IS NOT NULL)),
        CHECK (planned_end_at > started_at),
        CHECK (status = 'active' OR ended_at IS NOT NULL)
      );
      CREATE UNIQUE INDEX ux_blocker_sessions_single_active ON blocker_sessions(active_slot);
      CREATE INDEX ix_blocker_sessions_started ON blocker_sessions(started_at);

      CREATE TABLE blocker_schedules (
        id            TEXT    PRIMARY KEY,
        name          TEXT    NOT NULL,
        weekdays_mask INTEGER NOT NULL CHECK (weekdays_mask BETWEEN 1 AND 127),
        start_minute  INTEGER NOT NULL CHECK (start_minute BETWEEN 0 AND 1439),
        end_minute    INTEGER NOT NULL CHECK (end_minute BETWEEN 0 AND 1439),
        selection_id  TEXT    NOT NULL REFERENCES blocker_selections(id),
        enabled       INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        skip_until    INTEGER,
        created_at    INTEGER NOT NULL,
        updated_at    INTEGER NOT NULL,
        CHECK (start_minute <> end_minute)
      );

      CREATE TABLE blocker_limits (
        id           TEXT    PRIMARY KEY,
        selection_id TEXT    NOT NULL UNIQUE REFERENCES blocker_selections(id),
        limit_min    INTEGER NOT NULL CHECK (limit_min > 0),
        enabled      INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        created_at   INTEGER NOT NULL,
        updated_at   INTEGER NOT NULL
      );
    `);
  },
};
