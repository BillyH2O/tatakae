import {
  parseScreenTimeCategory,
  type ScreenTimeApp,
  type ScreenTimeCategory,
  type ScreenTimeUsageRow,
} from '../../domain/screenTime';
import { asLocalDate } from '../../domain/time/localDate';
import type { EpochMs, LocalDate } from '../../domain/types';
import type { SqlDb } from '../SqlDb';

interface UsageRow {
  day: string;
  package: string;
  ms: number;
}

interface AppRow {
  package: string;
  label: string;
  system_category: string;
  category_override: string | null;
}

/**
 * Stores measured usage. A day only grows while it lasts, and Android drops old events: an
 * update never lowers what was stored (a later read of a half-forgotten day must not erase it).
 */
export async function saveScreenTimeUsage(db: SqlDb, rows: readonly ScreenTimeUsageRow[]): Promise<void> {
  for (const row of rows) {
    await db.run(
      `INSERT INTO screen_time_usage (day, package, ms) VALUES (?, ?, ?)
       ON CONFLICT (day, package) DO UPDATE SET ms = MAX(ms, excluded.ms)`,
      [row.day, row.packageName, row.ms],
    );
  }
}

/** Refreshes names and declared categories; the user's own category is kept. */
export async function saveScreenTimeApps(
  db: SqlDb,
  apps: readonly { packageName: string; label: string; systemCategory: ScreenTimeCategory }[],
  now: EpochMs,
): Promise<void> {
  for (const app of apps) {
    await db.run(
      `INSERT INTO screen_time_apps (package, label, system_category, category_override, updated_at)
       VALUES (?, ?, ?, NULL, ?)
       ON CONFLICT (package) DO UPDATE SET
         label = excluded.label, system_category = excluded.system_category, updated_at = excluded.updated_at`,
      [app.packageName, app.label, app.systemCategory, now],
    );
  }
}

/** The user's category for an app (null: back to the one Android declares). */
export async function setScreenTimeCategory(
  db: SqlDb,
  packageName: string,
  category: ScreenTimeCategory | null,
  now: EpochMs,
): Promise<void> {
  await db.run('UPDATE screen_time_apps SET category_override = ?, updated_at = ? WHERE package = ?', [
    category,
    now,
    packageName,
  ]);
}

export async function listScreenTimeUsage(db: SqlDb, from: LocalDate, to: LocalDate): Promise<ScreenTimeUsageRow[]> {
  const rows = await db.all<UsageRow>(
    'SELECT day, package, ms FROM screen_time_usage WHERE day >= ? AND day <= ? ORDER BY day, package',
    [from, to],
  );
  return rows.map((row) => ({ day: asLocalDate(row.day), packageName: row.package, ms: row.ms }));
}

export async function listScreenTimeApps(db: SqlDb): Promise<ScreenTimeApp[]> {
  const rows = await db.all<AppRow>(
    'SELECT package, label, system_category, category_override FROM screen_time_apps ORDER BY label',
  );
  return rows.map((row) => ({
    packageName: row.package,
    label: row.label,
    systemCategory: parseScreenTimeCategory(row.system_category) ?? 'other',
    categoryOverride: parseScreenTimeCategory(row.category_override),
  }));
}

/** First day with measured usage, or null before the first measure. */
export async function firstScreenTimeDay(db: SqlDb): Promise<LocalDate | null> {
  const row = await db.get<{ day: string | null }>('SELECT MIN(day) AS day FROM screen_time_usage');
  return row?.day ? asLocalDate(row.day) : null;
}
