import {
  appShares,
  categoryShares,
  measuredDayCount,
  parseScreenTimeCategory,
  type ScreenTimeApp,
  screenSecondsByDay,
  secondsBetween,
  syncWindow,
  usageRows,
} from '../screenTime';
import { asLocalDate as d, startOfLocalDay } from '../time/localDate';

const MIN = 60_000;

const apps: ScreenTimeApp[] = [
  { packageName: 'com.insta', label: 'Insta', systemCategory: 'social', categoryOverride: null },
  { packageName: 'com.tube', label: 'Tube', systemCategory: 'video', categoryOverride: null },
  // Android says "other"; the user filed it under communication.
  { packageName: 'com.chat', label: 'Chat', systemCategory: 'other', categoryOverride: 'communication' },
];

const rows = [
  { day: d('2026-11-02'), packageName: 'com.insta', ms: 30 * MIN },
  { day: d('2026-11-02'), packageName: 'com.tube', ms: 60 * MIN },
  { day: d('2026-11-03'), packageName: 'com.insta', ms: 10 * MIN },
  { day: d('2026-11-03'), packageName: 'com.chat', ms: 5 * MIN },
  { day: d('2026-11-03'), packageName: 'com.unknown', ms: 2 * MIN },
];

describe('screen time', () => {
  it('splits the last days at local midnights and stops the last one at now', () => {
    const now = startOfLocalDay(d('2026-11-06')) + 10 * 3_600_000;
    const { days, boundaries } = syncWindow(d('2026-11-06'), now, 3);
    expect(days).toEqual(['2026-11-04', '2026-11-05', '2026-11-06']);
    expect(boundaries).toEqual([
      startOfLocalDay(d('2026-11-04')),
      startOfLocalDay(d('2026-11-05')),
      startOfLocalDay(d('2026-11-06')),
      now,
    ]);
  });

  it('turns a native report into rows, dropping zeros and bad values', () => {
    const result = usageRows([d('2026-11-05'), d('2026-11-06')], {
      days: [{ 'com.a': 1500.4, 'com.b': 0 }, { 'com.a': Number.NaN, 'com.c': 10 }],
      apps: {},
    });
    expect(result).toEqual([
      { day: '2026-11-05', packageName: 'com.a', ms: 1500 },
      { day: '2026-11-06', packageName: 'com.c', ms: 10 },
    ]);
  });

  it('sums seconds per day, for all apps or one category (user category wins)', () => {
    const all = screenSecondsByDay(rows, apps);
    expect(all.get(d('2026-11-02'))).toBe(90 * 60);
    expect(all.get(d('2026-11-03'))).toBe(17 * 60);
    const social = screenSecondsByDay(rows, apps, 'social');
    expect(social.get(d('2026-11-03'))).toBe(10 * 60);
    expect(screenSecondsByDay(rows, apps, 'communication').get(d('2026-11-03'))).toBe(5 * 60);
    // An app never described falls under "other".
    expect(screenSecondsByDay(rows, apps, 'other').get(d('2026-11-03'))).toBe(2 * 60);
    expect(secondsBetween(all, d('2026-11-03'), d('2026-11-30'))).toBe(17 * 60);
  });

  it('ranks categories and apps on a common scale', () => {
    expect(categoryShares(rows, apps, d('2026-11-01'), d('2026-11-30'))).toEqual([
      { key: 'video', sec: 3600, ratio: 1 },
      { key: 'social', sec: 2400, ratio: 2400 / 3600 },
      { key: 'communication', sec: 300, ratio: 300 / 3600 },
      { key: 'other', sec: 120, ratio: 120 / 3600 },
    ]);
    expect(appShares(rows, apps, d('2026-11-03'), d('2026-11-03'), 'social')).toEqual([
      { key: 'com.insta', sec: 600, ratio: 1 },
    ]);
  });

  it('counts the measured days of a period', () => {
    expect(measuredDayCount(d('2026-11-01'), d('2026-11-07'), d('2026-11-05'), d('2026-11-03'))).toBe(3);
    expect(measuredDayCount(d('2026-11-01'), d('2026-11-07'), d('2026-11-05'), null)).toBe(0);
  });

  it('accepts only known categories', () => {
    expect(parseScreenTimeCategory('game')).toBe('game');
    expect(parseScreenTimeCategory('casino')).toBeNull();
    expect(parseScreenTimeCategory(4)).toBeNull();
  });
});
