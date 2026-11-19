/** @jest-environment node */
import { listScreenTimeApps, listScreenTimeUsage } from '../../db/repositories';
import { asLocalDate as d, startOfLocalDay } from '../../domain/time/localDate';
import { createFakeBlockerProvider } from '../../test/fakeBlockerProvider';
import { createFakeClock } from '../../test/fakeClock';
import { createMigratedDb } from '../../test/factories';
import { configureBlocker } from '../blockerService';
import { getScreenTimeSource, syncScreenTime } from '../screenTimeService';

const NOW = startOfLocalDay(d('2026-11-06')) + 15 * 3_600_000;

describe('screen time service', () => {
  it('stores the measured days and app categories (Android with usage access)', async () => {
    const clock = createFakeClock(NOW);
    const fake = createFakeBlockerProvider(clock);
    fake.dailyUsage = {
      days: [{ 'com.a': 60_000 }, { 'com.a': 120_000, 'com.b': 30_000 }],
      apps: { 'com.a': { label: 'A', category: 'social' }, 'com.b': { label: 'B', category: 'other' } },
    };
    configureBlocker(fake);
    const db = await createMigratedDb();

    expect(await getScreenTimeSource()).toEqual({ kind: 'measured' });
    expect(await syncScreenTime(db, clock, 2)).toBe(true);
    expect(fake.dailyUsageCalls[0]).toEqual([startOfLocalDay(d('2026-11-05')), startOfLocalDay(d('2026-11-06')), NOW]);
    expect(await listScreenTimeUsage(db, d('2026-11-01'), d('2026-11-30'))).toEqual([
      { day: '2026-11-05', packageName: 'com.a', ms: 60_000 },
      { day: '2026-11-06', packageName: 'com.a', ms: 120_000 },
      { day: '2026-11-06', packageName: 'com.b', ms: 30_000 },
    ]);
    expect((await listScreenTimeApps(db)).map((app) => app.systemCategory)).toEqual(['social', 'other']);
  });

  it('measures nothing without usage access, and never on iOS', async () => {
    const clock = createFakeClock(NOW);
    const android = createFakeBlockerProvider(clock);
    android.missing = ['usageAccess'];
    configureBlocker(android);
    const db = await createMigratedDb();
    expect(await getScreenTimeSource()).toEqual({ kind: 'needsPermission', permission: 'usageAccess' });
    expect(await syncScreenTime(db, clock)).toBe(false);

    configureBlocker(createFakeBlockerProvider(clock, { platform: 'ios' }));
    expect(await getScreenTimeSource()).toEqual({ kind: 'systemReport' });
    expect(await syncScreenTime(db, clock)).toBe(false);
    expect(await listScreenTimeUsage(db, d('2026-11-01'), d('2026-11-30'))).toEqual([]);
  });
});
