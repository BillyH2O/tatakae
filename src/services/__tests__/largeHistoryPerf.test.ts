/** @jest-environment node */
import { DEMO_DB_NAME } from '../../config/databaseNames';
import {
  listCountedSessionsStartedBetween,
  listFocusByCategoryBetween,
  listFocusByDay,
  listHabits,
  listHabitFocusSessions,
  listOccurrencesBetween,
  listRadarSessions,
  listSessionHistory,
} from '../../db/repositories';
import { buildFocusByDay } from '../../domain/totals';
import { addDays, asLocalDate as d } from '../../domain/time/localDate';
import { createMigratedDb } from '../../test/factories';
import { createFakeClock, createSequentialIds } from '../../test/fakeClock';
import { seedDemo } from '../demo/seedDemo';

/** A player two years in: what a loyal user's phone holds. */
const HISTORY_DAYS = 730;

// `jest.mock` is hoisted above the constants: the 730 is HISTORY_DAYS.
jest.mock('../../config/product', () => {
  const actual = jest.requireActual('../../config/product');
  return { ...actual, PRODUCT: { ...actual.PRODUCT, demo: { ...actual.PRODUCT.demo, historyDays: 730 } } };
});

const NOW = new Date(2026, 9, 22, 20, 0, 0).getTime();
const TODAY = d('2026-10-22');
const YEAR_AGO = addDays(TODAY, -365);
const DAY_MS = 86_400_000;

/**
 * Budget for the reads behind Home, Quests and Stats on a two-year history (about 10 ms measured
 * on a dev machine, November 2026). Generous on purpose
 * (a slow CI machine must pass): it catches an order-of-magnitude regression (a lost index, an N+1,
 * a quadratic loop), not a few milliseconds. On a phone the same reads run several times slower.
 */
const READS_BUDGET_MS = 150;

describe('two years of history', () => {
  let db: Awaited<ReturnType<typeof createMigratedDb>>;

  beforeAll(async () => {
    db = await createMigratedDb(NOW);
    await seedDemo(db, createFakeClock(NOW), createSequentialIds('perf'), { databaseName: DEMO_DB_NAME, seed: 42 });
  }, 60_000);

  it('holds a realistic amount of data', async () => {
    const sessions = (await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM sessions'))!.n;
    const occurrences = (await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM habit_occurrences'))!.n;
    expect(sessions).toBeGreaterThan(HISTORY_DAYS);
    expect(occurrences).toBeGreaterThan(HISTORY_DAYS);
  });

  it(`reads a year of Home, Quests and Stats data within ${READS_BUDGET_MS} ms`, async () => {
    const habits = await listHabits(db);
    const started = performance.now();
    const byDay = await listFocusByDay(db, YEAR_AGO, TODAY);
    buildFocusByDay(byDay);
    await listFocusByCategoryBetween(db, YEAR_AGO, TODAY);
    await listCountedSessionsStartedBetween(db, NOW - 365 * DAY_MS, NOW);
    await listRadarSessions(db, NOW - 365 * DAY_MS, NOW);
    await listOccurrencesBetween(db, YEAR_AGO, TODAY);
    await listSessionHistory(db, 100);
    for (const habit of habits) await listHabitFocusSessions(db, habit.id, 50);
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(READS_BUDGET_MS);
  });
});
