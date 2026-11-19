/** @jest-environment node */
import { asLocalDate as d } from '../../domain/time/localDate';
import { createMigratedDb, T0 } from '../../test/factories';
import {
  firstScreenTimeDay,
  listScreenTimeApps,
  listScreenTimeUsage,
  saveScreenTimeApps,
  saveScreenTimeUsage,
  setScreenTimeCategory,
} from '../repositories';

describe('screen time repository', () => {
  it('never lowers a stored day (Android forgets old events)', async () => {
    const db = await createMigratedDb();
    expect(await firstScreenTimeDay(db)).toBeNull();
    await saveScreenTimeUsage(db, [{ day: d('2026-11-05'), packageName: 'com.a', ms: 5000 }]);
    await saveScreenTimeUsage(db, [
      { day: d('2026-11-05'), packageName: 'com.a', ms: 3000 },
      { day: d('2026-11-06'), packageName: 'com.a', ms: 1000 },
    ]);
    await saveScreenTimeUsage(db, [{ day: d('2026-11-06'), packageName: 'com.a', ms: 4000 }]);
    expect(await listScreenTimeUsage(db, d('2026-11-01'), d('2026-11-30'))).toEqual([
      { day: '2026-11-05', packageName: 'com.a', ms: 5000 },
      { day: '2026-11-06', packageName: 'com.a', ms: 4000 },
    ]);
    expect(await firstScreenTimeDay(db)).toBe('2026-11-05');
  });

  it('keeps the user category when Android describes the app again', async () => {
    const db = await createMigratedDb();
    await saveScreenTimeApps(db, [{ packageName: 'com.a', label: 'A', systemCategory: 'other' }], T0);
    await setScreenTimeCategory(db, 'com.a', 'communication', T0 + 1);
    await saveScreenTimeApps(db, [{ packageName: 'com.a', label: 'A2', systemCategory: 'social' }], T0 + 2);
    expect(await listScreenTimeApps(db)).toEqual([
      { packageName: 'com.a', label: 'A2', systemCategory: 'social', categoryOverride: 'communication' },
    ]);
    await setScreenTimeCategory(db, 'com.a', null, T0 + 3);
    expect((await listScreenTimeApps(db))[0]?.categoryOverride).toBeNull();
  });
});
