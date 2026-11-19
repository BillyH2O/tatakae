import { addDays, startOfLocalDay, startOfNextLocalDay } from './time/localDate';
import type { EpochMs, LocalDate } from './types';

/**
 * Screen time (Android): measured foreground time per app and per local day, stored day by day
 * because Android keeps the raw events for about a week. iOS never hands the minutes to the app.
 */

/** Android declares the first ones (ApplicationInfo.category); the user can also pick the others. */
export const SCREEN_TIME_CATEGORIES = [
  'social',
  'communication',
  'video',
  'game',
  'audio',
  'image',
  'news',
  'web',
  'shopping',
  'maps',
  'productivity',
  'education',
  'other',
] as const;

export type ScreenTimeCategory = (typeof SCREEN_TIME_CATEGORIES)[number];

export function parseScreenTimeCategory(value: unknown): ScreenTimeCategory | null {
  return typeof value === 'string' && (SCREEN_TIME_CATEGORIES as readonly string[]).includes(value)
    ? (value as ScreenTimeCategory)
    : null;
}

/** An app seen in screen time, with the category Android declares and the one the user chose. */
export interface ScreenTimeApp {
  packageName: string;
  label: string;
  systemCategory: ScreenTimeCategory;
  categoryOverride: ScreenTimeCategory | null;
}

export interface ScreenTimeUsageRow {
  day: LocalDate;
  packageName: string;
  ms: number;
}

/** What the native side measured for consecutive days (`days[i]` = package → ms). */
export interface DailyUsageReport {
  days: Record<string, number>[];
  apps: Record<string, { label: string; category: ScreenTimeCategory }>;
}

export const categoryOf = (app: Pick<ScreenTimeApp, 'systemCategory' | 'categoryOverride'>): ScreenTimeCategory =>
  app.categoryOverride ?? app.systemCategory;

/**
 * The last `count` local days up to `today`, and the instants that split them:
 * [start of the first day, …, start of today, now]. The last day stops at `now`.
 */
export function syncWindow(today: LocalDate, now: EpochMs, count: number): { days: LocalDate[]; boundaries: EpochMs[] } {
  const days: LocalDate[] = [];
  for (let i = count - 1; i >= 0; i -= 1) days.push(addDays(today, -i));
  const boundaries = days.map(startOfLocalDay);
  const last = days[days.length - 1];
  boundaries.push(last === undefined ? now : Math.min(now, startOfNextLocalDay(last)));
  return { days, boundaries };
}

/** Flattens a native report into rows (zero and malformed entries dropped). */
export function usageRows(days: readonly LocalDate[], report: DailyUsageReport): ScreenTimeUsageRow[] {
  const rows: ScreenTimeUsageRow[] = [];
  days.forEach((day, index) => {
    const byPackage = report.days[index];
    if (!byPackage) return;
    for (const [packageName, ms] of Object.entries(byPackage)) {
      if (Number.isFinite(ms) && ms > 0) rows.push({ day, packageName, ms: Math.round(ms) });
    }
  });
  return rows;
}

const SEC = 1000;

function appIndex(apps: readonly ScreenTimeApp[]): Map<string, ScreenTimeApp> {
  return new Map(apps.map((app) => [app.packageName, app]));
}

function inCategory(
  index: Map<string, ScreenTimeApp>,
  packageName: string,
  category: ScreenTimeCategory | null,
): boolean {
  if (category === null) return true;
  const app = index.get(packageName);
  return (app ? categoryOf(app) : 'other') === category;
}

/** Seconds per day, optionally for one category only. */
export function screenSecondsByDay(
  rows: readonly ScreenTimeUsageRow[],
  apps: readonly ScreenTimeApp[],
  category: ScreenTimeCategory | null = null,
): Map<LocalDate, number> {
  const index = appIndex(apps);
  const byDay = new Map<LocalDate, number>();
  for (const row of rows) {
    if (!inCategory(index, row.packageName, category)) continue;
    byDay.set(row.day, (byDay.get(row.day) ?? 0) + row.ms / SEC);
  }
  for (const [day, sec] of byDay) byDay.set(day, Math.round(sec));
  return byDay;
}

export interface ScreenTimeShare<K extends string> {
  key: K;
  sec: number;
  /** 0..1 on a common scale: the biggest entry is 1. */
  ratio: number;
}

function shares<K extends string>(totals: Map<K, number>): ScreenTimeShare<K>[] {
  const list = [...totals.entries()]
    .map(([key, ms]) => ({ key, sec: Math.round(ms / SEC) }))
    .filter((entry) => entry.sec > 0)
    .sort((a, b) => b.sec - a.sec || a.key.localeCompare(b.key));
  const max = list[0]?.sec ?? 0;
  return list.map((entry) => ({ ...entry, ratio: max > 0 ? entry.sec / max : 0 }));
}

const between = (row: ScreenTimeUsageRow, from: LocalDate, to: LocalDate) => row.day >= from && row.day <= to;

/** Time per category in `[from, to]`, biggest first. */
export function categoryShares(
  rows: readonly ScreenTimeUsageRow[],
  apps: readonly ScreenTimeApp[],
  from: LocalDate,
  to: LocalDate,
): ScreenTimeShare<ScreenTimeCategory>[] {
  const index = appIndex(apps);
  const totals = new Map<ScreenTimeCategory, number>();
  for (const row of rows) {
    if (!between(row, from, to)) continue;
    const app = index.get(row.packageName);
    const category = app ? categoryOf(app) : 'other';
    totals.set(category, (totals.get(category) ?? 0) + row.ms);
  }
  return shares(totals);
}

/** Time per app in `[from, to]` (optionally one category), biggest first. */
export function appShares(
  rows: readonly ScreenTimeUsageRow[],
  apps: readonly ScreenTimeApp[],
  from: LocalDate,
  to: LocalDate,
  category: ScreenTimeCategory | null = null,
): ScreenTimeShare<string>[] {
  const index = appIndex(apps);
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (!between(row, from, to) || !inCategory(index, row.packageName, category)) continue;
    totals.set(row.packageName, (totals.get(row.packageName) ?? 0) + row.ms);
  }
  return shares(totals);
}

/** Total seconds in `[from, to]`. */
export function secondsBetween(byDay: ReadonlyMap<LocalDate, number>, from: LocalDate, to: LocalDate): number {
  let total = 0;
  for (const [day, sec] of byDay) if (day >= from && day <= to) total += sec;
  return total;
}

/** Days of `[from, to]` that are measured (not before the first measured day, not after today). */
export function measuredDayCount(from: LocalDate, to: LocalDate, today: LocalDate, firstDay: LocalDate | null): number {
  if (firstDay === null) return 0;
  const start = from > firstDay ? from : firstDay;
  const end = to < today ? to : today;
  let count = 0;
  for (let day = start; day <= end; day = addDays(day, 1)) count += 1;
  return count;
}
