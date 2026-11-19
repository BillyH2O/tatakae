/** @jest-environment node */
import { PRODUCT } from '../../config/product';
import { getSchemaVersion, migrate } from '../migrate';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from '../migrations';
import type { Migration } from '../migrations/types';
import { T0 } from '../../test/factories';
import { createNodeDb } from '../../test/sqliteNodeDb';

const EXPECTED_TABLES = [
  'app_state',
  'blocker_limits',
  'blocker_schedules',
  'blocker_selections',
  'blocker_sessions',
  'blocking_events',
  'campaign_checks',
  'campaign_enrollments',
  'categories',
  'daily_goal_versions',
  'focus_ratings',
  'habit_occurrences',
  'habits',
  'journal_days',
  'journal_entries',
  'profile',
  'scheduled_notifications',
  'screen_time_apps',
  'screen_time_usage',
  'session_corrections',
  'session_day_segments',
  'session_pauses',
  'sessions',
  'settings',
  'sync_meta',
  'sync_outbox',
  'tasks',
  'wallet_transactions',
  'wallets',
  'weekly_goal_versions',
  'why_domains',
  'why_objectives',
  'why_photos',
  'why_step_resources',
  'why_step_subtasks',
  'why_steps',
  'xp_transactions',
];

describe('migrations', () => {
  it('migrates an empty database to the latest version', async () => {
    const db = createNodeDb();
    expect(await getSchemaVersion(db)).toBe(0);
    const version = await migrate(db, { now: T0 });
    expect(version).toBe(LATEST_SCHEMA_VERSION);
    expect(version).toBe(27);
    expect(await getSchemaVersion(db)).toBe(27);

    const tables = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    expect(tables.map((t) => t.name)).toEqual(EXPECTED_TABLES);
  });

  it('is idempotent: running twice changes nothing, wallet created once', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0 });
    await migrate(db, { now: T0 + 1000 });
    const wallets = await db.all<{ id: string; currency: string; created_at: number }>('SELECT * FROM wallets');
    expect(wallets).toEqual([{ id: 'wallet-crystal', currency: 'crystal', created_at: T0 }]);
    const txCount = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM wallet_transactions');
    expect(txCount?.n).toBe(0);
  });

  it('starts with no demo or seed data (real, empty database)', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0 });
    for (const table of ['profile', 'tasks', 'habits', 'sessions', 'xp_transactions', 'daily_goal_versions']) {
      const row = await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
      expect(`${table}:${row?.n}`).toBe(`${table}:0`);
    }
  });

  it('024 replaces every category with the 8 fixed ones and clears old references', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0, migrations: MIGRATIONS.slice(0, 23) });
    await db.run(
      "INSERT INTO categories (id, name, icon, color, sort_order, created_at, updated_at) VALUES ('c1', 'Études', 'school', '#4C9BFF', 0, 1, 1)",
    );
    await db.run("INSERT INTO tasks (id, title, category_id, created_at, updated_at) VALUES ('t1', 'Ship', 'c1', 1, 1)");
    expect(await migrate(db, { now: T0 })).toBe(LATEST_SCHEMA_VERSION);
    const rows = await db.all<{ id: string }>('SELECT id FROM categories ORDER BY sort_order');
    expect(rows.map((row) => row.id)).toEqual(PRODUCT.categories.fixed.map((category) => category.id));
    expect(await db.get('SELECT category_id FROM tasks')).toEqual({ category_id: null });
  });

  it('keeps existing data when a later migration is applied', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0 });
    await db.run(
      "INSERT INTO categories (id, name, icon, color, sort_order, created_at, updated_at) VALUES ('c1', 'Études', 'school', '#4C9BFF', 9, 1, 1)",
    );
    const extra: Migration = {
      version: LATEST_SCHEMA_VERSION + 1,
      name: 'add-note',
      up: async (tx) => {
        await tx.exec('ALTER TABLE categories ADD COLUMN note TEXT');
      },
    };
    expect(await migrate(db, { migrations: [...MIGRATIONS, extra] })).toBe(LATEST_SCHEMA_VERSION + 1);
    const row = await db.get<{ name: string; note: string | null }>("SELECT name, note FROM categories WHERE id = 'c1'");
    expect(row).toEqual({ name: 'Études', note: null });
  });

  it('002 gives existing habits the default color and icon without losing data', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0, migrations: MIGRATIONS.slice(0, 1) });
    await db.run(
      "INSERT INTO habits (id, title, weekdays_mask, start_local_date, created_at, updated_at) VALUES ('h1', 'Read', 127, '2026-10-22', 1, 1)",
    );
    expect(await migrate(db, { now: T0 })).toBe(LATEST_SCHEMA_VERSION);
    const row = await db.get<{ title: string; color: string; icon: string }>('SELECT title, color, icon FROM habits');
    expect(row).toEqual({ title: 'Read', color: PRODUCT.habits.defaultColor, icon: PRODUCT.habits.defaultIcon });
  });

  it('003 adds empty why fields on profile without touching other columns', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0, migrations: MIGRATIONS.slice(0, 2) });
    await db.run(
      "INSERT INTO profile (id, display_name, avatar_uri, start_local_date, created_at, updated_at) VALUES (1, 'A', NULL, '2026-10-22', 1, 1)",
    );
    expect(await migrate(db, { now: T0 })).toBe(LATEST_SCHEMA_VERSION);
    const row = await db.get<{ display_name: string; why_slogan: string; why_detail: string }>(
      'SELECT display_name, why_slogan, why_detail FROM profile',
    );
    expect(row).toEqual({ display_name: 'A', why_slogan: '', why_detail: '' });
  });

  it('004 keeps existing quests as a yes/no check', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0, migrations: MIGRATIONS.slice(0, 3) });
    await db.run(
      "INSERT INTO habits (id, title, weekdays_mask, start_local_date, created_at, updated_at) VALUES ('h1', 'Read', 127, '2026-10-22', 1, 1)",
    );
    await db.run(
      "INSERT INTO tasks (id, title, priority, created_at, updated_at) VALUES ('t1', 'Ship', 1, 1, 1)",
    );
    expect(await migrate(db, { now: T0 })).toBe(LATEST_SCHEMA_VERSION);
    const habit = await db.get<{ tracking_method: string; tracking_target: number }>(
      'SELECT tracking_method, tracking_target FROM habits',
    );
    const task = await db.get<{ tracking_method: string; tracking_target: number }>(
      'SELECT tracking_method, tracking_target FROM tasks',
    );
    expect(habit).toEqual({ tracking_method: 'yes_no', tracking_target: 1 });
    expect(task).toEqual({ tracking_method: 'yes_no', tracking_target: 1 });
  });

  it('011 moves journal text into ideas without a mood', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0, migrations: MIGRATIONS.slice(0, 10) });
    await db.run(
      "INSERT INTO journal_entries (local_date, body, created_at, updated_at) VALUES ('2026-10-21', 'Calm day.', 1, 2)",
    );
    expect(await migrate(db, { now: T0 })).toBe(LATEST_SCHEMA_VERSION);
    const row = await db.get('SELECT local_date, mood, ideas, went_well, created_at, updated_at FROM journal_days');
    expect(row).toEqual({
      local_date: '2026-10-21',
      mood: null,
      ideas: 'Calm day.',
      went_well: '',
      created_at: 1,
      updated_at: 2,
    });
  });

  it('013 adds the App Blocker tables, keeps earlier data, and allows one active manual block', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0, migrations: MIGRATIONS.slice(0, 12) });
    await db.run(
      "INSERT INTO categories (id, name, icon, color, sort_order, created_at, updated_at) VALUES ('c1', 'Work', 'briefcase', '#4C9BFF', 0, 1, 1)",
    );
    expect(await migrate(db, { now: T0 })).toBe(LATEST_SCHEMA_VERSION);
    expect(await db.get("SELECT name FROM categories WHERE id = 'work'")).toEqual({ name: 'Work' });
    await db.run(
      "INSERT INTO blocker_selections (id, name, created_at, updated_at) VALUES ('default', 'default', 1, 1)",
    );
    const insert = (id: string) =>
      db.run(
        `INSERT INTO blocker_sessions (id, selection_id, status, active_slot, started_at, planned_end_at, app_count, created_at, updated_at)
         VALUES (?, 'default', 'active', 1, 1, 2, 1, 1, 1)`,
        [id],
      );
    await insert('b1');
    await expect(insert('b2')).rejects.toThrow();
    await expect(
      db.run(
        "INSERT INTO blocker_schedules (id, name, weekdays_mask, start_minute, end_minute, selection_id, created_at, updated_at) VALUES ('s', 'x', 0, 60, 120, 'default', 1, 1)",
      ),
    ).rejects.toThrow();
  });

  it('019 turns the main list and schedule-owned selections into named families', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0, migrations: MIGRATIONS.slice(0, 18) });
    await db.exec(`
      INSERT INTO blocker_selections (id, name, created_at, updated_at) VALUES ('default', 'default', 1, 1);
      INSERT INTO blocker_selections (id, name, created_at, updated_at) VALUES ('sel-1', 'sel-1', 2, 2);
      INSERT INTO blocker_selections (id, name, created_at, updated_at) VALUES ('lim-1', 'lim-1', 3, 3);
      INSERT INTO blocker_schedules (id, name, weekdays_mask, start_minute, end_minute, selection_id, created_at, updated_at)
        VALUES ('s1', 'Work focus', 31, 540, 720, 'sel-1', 1, 1);
    `);
    expect(await migrate(db, { now: T0 })).toBe(LATEST_SCHEMA_VERSION);
    expect(await db.all('SELECT id, name, is_family FROM blocker_selections ORDER BY id')).toEqual([
      { id: 'default', name: 'default', is_family: 1 },
      { id: 'lim-1', name: 'lim-1', is_family: 0 },
      { id: 'sel-1', name: 'Work focus', is_family: 1 },
    ]);
  });

  it('rolls a failing migration back entirely, including user_version', async () => {
    const db = createNodeDb();
    await migrate(db, { now: T0 });
    const broken: Migration = {
      version: LATEST_SCHEMA_VERSION + 1,
      name: 'broken',
      up: async (tx) => {
        await tx.exec('CREATE TABLE half_done (id INTEGER)');
        await tx.exec('THIS IS NOT SQL');
      },
    };
    await expect(migrate(db, { migrations: [...MIGRATIONS, broken] })).rejects.toThrow();
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    const leftover = await db.get('SELECT name FROM sqlite_master WHERE name = ?', ['half_done']);
    expect(leftover).toBeNull();
  });
});
