import { PRODUCT } from '../config/product';
import {
  firstScreenTimeDay,
  listScreenTimeApps,
  listScreenTimeUsage,
  saveScreenTimeApps,
  saveScreenTimeUsage,
  setScreenTimeCategory,
} from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import {
  type ScreenTimeApp,
  type ScreenTimeCategory,
  type ScreenTimeUsageRow,
  syncWindow,
  usageRows,
} from '../domain/screenTime';
import { toLocalDate } from '../domain/time/localDate';
import type { LocalDate } from '../domain/types';
import { getBlockerProvider } from './blockerService';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';

/**
 * Where screen time comes from on this device:
 * - `measured`: Android with usage access; minutes are stored per app and day in SQLite.
 * - `systemReport`: iOS; the system draws the report itself (DeviceActivityReport), the app never
 *   reads the minutes.
 * - `needsPermission`: the user has not granted usage access (Android) or Screen Time (iOS) yet.
 * - `unavailable`: web, Expo Go, a build without the native module or its entitlement.
 */
export type ScreenTimeSource =
  | { kind: 'measured' }
  | { kind: 'systemReport' }
  | { kind: 'needsPermission'; permission: 'usageAccess' | 'screenTime' }
  | { kind: 'unavailable' };

export async function getScreenTimeSource(): Promise<ScreenTimeSource> {
  const provider = getBlockerProvider();
  const capabilities = await provider.getCapabilities();
  if (!capabilities.available) return { kind: 'unavailable' };
  const authorization = await provider.getAuthorization();
  if (capabilities.platform === 'ios') {
    return authorization.missing.includes('screenTime')
      ? { kind: 'needsPermission', permission: 'screenTime' }
      : { kind: 'systemReport' };
  }
  if (!capabilities.canReadUsage) return { kind: 'unavailable' };
  return authorization.missing.includes('usageAccess')
    ? { kind: 'needsPermission', permission: 'usageAccess' }
    : { kind: 'measured' };
}

/** Opens the system screen (Android) or prompt (iOS); the result is read again on return. */
export async function requestScreenTimePermission(permission: 'usageAccess' | 'screenTime'): Promise<void> {
  try {
    await getBlockerProvider().requestAuthorization(permission);
  } catch (error) {
    console.warn('Screen time permission request failed', error);
  }
  dataEvents.emit('screenTime');
}

/**
 * Reads the last `dayCount` days from the device and stores them. Returns false when nothing can
 * be measured here (no permission, iOS, web): nothing is ever estimated.
 */
export async function syncScreenTime(
  db: SqlDb,
  clock: Clock,
  dayCount: number = PRODUCT.screenTime.syncDays,
): Promise<boolean> {
  const source = await getScreenTimeSource();
  if (source.kind !== 'measured') return false;
  const now = clock.now();
  const { days, boundaries } = syncWindow(toLocalDate(now), now, dayCount);
  const report = await getBlockerProvider().getDailyUsage(boundaries);
  if (!report) return false;
  const rows = usageRows(days, report);
  const apps = Object.entries(report.apps).map(([packageName, app]) => ({
    packageName,
    label: app.label,
    systemCategory: app.category,
  }));
  await db.transaction(async (tx) => {
    await saveScreenTimeApps(tx, apps, now);
    await saveScreenTimeUsage(tx, rows);
  });
  dataEvents.emit('screenTime');
  return true;
}

export interface ScreenTimeData {
  rows: ScreenTimeUsageRow[];
  apps: ScreenTimeApp[];
  /** First measured day ever (curves start there), null before any measure. */
  firstDay: LocalDate | null;
}

export async function loadScreenTimeData(db: SqlDb, from: LocalDate, to: LocalDate): Promise<ScreenTimeData> {
  const rows = await listScreenTimeUsage(db, from, to);
  const apps = await listScreenTimeApps(db);
  const firstDay = await firstScreenTimeDay(db);
  return { rows, apps, firstDay };
}

/** Moves an app to another category (null: back to the category Android declares). */
export async function setAppScreenTimeCategory(
  db: SqlDb,
  clock: Clock,
  packageName: string,
  category: ScreenTimeCategory | null,
): Promise<void> {
  await setScreenTimeCategory(db, packageName, category, clock.now());
  dataEvents.emit('screenTime');
}
