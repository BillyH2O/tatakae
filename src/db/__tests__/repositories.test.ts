/** @jest-environment node */
import { asLocalDate as d } from '../../domain/time/localDate';
import { createSequentialIds } from '../../test/fakeClock';
import { createMigratedDb, T0 } from '../../test/factories';
import { PRODUCT } from '../../config/product';
import {
  appStateRepo,
  createHabit,
  createProfile,
  createTask,
  getHabit,
  getTask,
  getProfile,
  deleteFuturePendingOccurrences,
  insertActiveSession,
  insertOccurrencesIgnore,
  insertXpOnce,
  listCategories,
  listDailyGoalVersions,
  listOccurrencesForHabit,
  listWeeklyGoalVersions,
  hideCategory,
  reorderCategories,
  showCategory,
  settingsRepo,
  totalXp,
  updateHabit,
  updateProfile,
  updateTask,
  upsertDailyGoal,
  upsertWeeklyGoal,
  xpForSession,
} from '../repositories';
import { resolveDayGoal } from '../../domain/goals';
import { maskFromWeekdays } from '../../domain/habits';

describe('profile repository', () => {
  it('has no profile on a fresh database, then stores and updates one', async () => {
    const db = await createMigratedDb();
    expect(await getProfile(db)).toBeNull();
    await createProfile(db, { displayName: '  Kaizen ', avatarUri: null, startLocalDate: d('2026-10-22') }, T0);
    expect(await getProfile(db)).toEqual({
      displayName: 'Kaizen',
      avatarUri: null,
      startLocalDate: '2026-10-22',
      whySlogan: '',
      whyDetail: '',
      createdAt: T0,
      updatedAt: T0,
    });
    await updateProfile(db, { avatarUri: 'file:///avatar.jpg' }, T0 + 5);
    expect(await getProfile(db)).toMatchObject({ displayName: 'Kaizen', avatarUri: 'file:///avatar.jpg', updatedAt: T0 + 5 });
  });

  it('allows a single profile row and rejects names over 24 characters', async () => {
    const db = await createMigratedDb();
    await createProfile(db, { displayName: 'A', avatarUri: null, startLocalDate: d('2026-10-22') }, T0);
    await expect(
      createProfile(db, { displayName: 'B', avatarUri: null, startLocalDate: d('2026-10-22') }, T0),
    ).rejects.toThrow();
    await expect(updateProfile(db, { displayName: 'x'.repeat(25) }, T0)).rejects.toThrow(/CHECK/);
  });
});

describe('categories repository', () => {
  it('ships the 8 fixed categories in order, and reorders them', async () => {
    const db = await createMigratedDb();
    const ids = PRODUCT.categories.fixed.map((category) => category.id as string);
    expect((await listCategories(db)).map((c) => c.id)).toEqual(ids);
    const reversed = [...ids].reverse();
    await reorderCategories(db, reversed, T0);
    expect((await listCategories(db)).map((c) => c.id)).toEqual(reversed);
  });

  it('hides a category without deleting it, and shows it again', async () => {
    const db = await createMigratedDb();
    await hideCategory(db, 'finances', T0);
    expect((await listCategories(db)).map((c) => c.id)).not.toContain('finances');
    expect(await listCategories(db, { includeArchived: true })).toHaveLength(8);
    await showCategory(db, 'finances', T0 + 1);
    expect(await listCategories(db)).toHaveLength(8);
  });
});

describe('goal versions repository', () => {
  it('never rewrites past versions; same date replaces only itself', async () => {
    const db = await createMigratedDb();
    const ids = createSequentialIds('g');
    await upsertDailyGoal(db, { id: ids(), weekday: 4, effectiveFrom: d('2026-10-01'), goalMin: 120, isRest: false }, T0);
    await upsertDailyGoal(db, { id: ids(), weekday: 4, effectiveFrom: d('2026-10-22'), goalMin: 60, isRest: false }, T0);
    await upsertDailyGoal(db, { id: ids(), weekday: 4, effectiveFrom: d('2026-10-22'), goalMin: 45, isRest: false }, T0);
    const versions = await listDailyGoalVersions(db);
    expect(versions).toHaveLength(2);
    expect(resolveDayGoal(d('2026-10-15'), versions, d('2026-10-01'))).toEqual({ kind: 'goal', minutes: 120 });
    expect(resolveDayGoal(d('2026-10-22'), versions, d('2026-10-01'))).toEqual({ kind: 'goal', minutes: 45 });
  });

  it('stores rest days without goal and weekly goals', async () => {
    const db = await createMigratedDb();
    await upsertDailyGoal(db, { id: 'r', weekday: 7, effectiveFrom: d('2026-10-01'), goalMin: 90, isRest: true }, T0);
    expect((await listDailyGoalVersions(db))[0]).toMatchObject({ weekday: 7, isRest: true, goalMin: null });
    await upsertWeeklyGoal(db, { effectiveFrom: d('2026-10-19'), goalMin: 660 }, T0);
    await upsertWeeklyGoal(db, { effectiveFrom: d('2026-10-19'), goalMin: 700 }, T0);
    expect(await listWeeklyGoalVersions(db)).toEqual([{ effectiveFrom: '2026-10-19', goalMin: 700 }]);
  });
});

describe('xp repository (anti double reward)', () => {
  async function withSession() {
    const db = await createMigratedDb();
    await db.run(
      `INSERT INTO sessions (id, source, mode, status, planned_sec, started_at, ended_at, focused_sec, finalized_at, created_at, updated_at)
       VALUES ('s1', 'timer', 'countdown', 'completed', 1500, 1, 2, 1500, 2, 1, 1)`,
    );
    return db;
  }

  it('inserts a reward once per source key, even when called concurrently', async () => {
    const db = await withSession();
    const input = (id: string) => ({ id, sourceKey: 'session:s1:r0', sessionId: 's1', amount: 25, ruleVersion: 'xp-v1' });
    const results = await Promise.all([insertXpOnce(db, input('x1'), T0), insertXpOnce(db, input('x2'), T0)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await totalXp(db)).toBe(25);
    expect(await xpForSession(db, 's1')).toBe(25);
  });

  it('supports negative correction deltas under their own key', async () => {
    const db = await withSession();
    await insertXpOnce(db, { id: 'x1', sourceKey: 'session:s1:r0', sessionId: 's1', amount: 25, ruleVersion: 'xp-v1' }, T0);
    await insertXpOnce(db, { id: 'x2', sourceKey: 'session:s1:r1', sessionId: 's1', amount: -5, ruleVersion: 'xp-v1' }, T0);
    expect(await xpForSession(db, 's1')).toBe(20);
    expect(await totalXp(db)).toBe(20);
  });

  it('starts at zero', async () => {
    expect(await totalXp(await createMigratedDb())).toBe(0);
  });
});

describe('habit occurrences repository', () => {
  it('insertOccurrencesIgnore is idempotent per habit and date', async () => {
    const db = await createMigratedDb();
    await createHabit(
      db,
      {
        id: 'h1',
        title: 'Read',
        categoryId: null,
        weekdaysMask: 127,
        reminderTime: null,
        startLocalDate: d('2026-10-22'),
      },
      T0,
    );
    const row = { id: 'o1', habitId: 'h1', localDate: d('2026-10-22') };
    expect(await insertOccurrencesIgnore(db, [row], T0)).toBe(1);
    expect(await insertOccurrencesIgnore(db, [{ ...row, id: 'o2' }], T0 + 1)).toBe(0);
    expect(await listOccurrencesForHabit(db, 'h1')).toHaveLength(1);
  });

  it('deleteFuturePendingOccurrences keeps past, kept-weekday, done and session-linked rows', async () => {
    const db = await createMigratedDb();
    await createHabit(
      db,
      { id: 'h1', title: 'Read', categoryId: null, weekdaysMask: 127, reminderTime: null, startLocalDate: d('2026-10-22') },
      T0,
    );
    // 2026-10-22 is a Thursday; 10-26 a Monday, the weekday the habit keeps.
    const dates = ['2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27'];
    await insertOccurrencesIgnore(db, dates.map((date, i) => ({ id: `o${i}`, habitId: 'h1', localDate: d(date) })), T0);
    await db.run("UPDATE habit_occurrences SET status = 'done', completed_at = ? WHERE id = 'o2'", [T0]);
    await insertActiveSession(
      db,
      { id: 's1', mode: 'stopwatch', plannedSec: null, categoryId: null, taskId: null, habitOccurrenceId: 'o3', blockingRequested: false },
      T0,
    );

    await deleteFuturePendingOccurrences(db, 'h1', d('2026-10-22'), maskFromWeekdays([1]));

    expect((await listOccurrencesForHabit(db, 'h1')).map((o) => o.id)).toEqual(['o0', 'o2', 'o3', 'o4']);
  });
});

describe('habit polarity and to-do look', () => {
  it('defaults habits to build, stores quit habits as a yes / no check', async () => {
    const db = await createMigratedDb();
    const base = { categoryId: null, weekdaysMask: 127, reminderTime: null, startLocalDate: d('2026-10-22') };
    await createHabit(db, { id: 'h1', title: 'Read', ...base }, T0);
    await createHabit(
      db,
      {
        id: 'h2',
        title: 'Smoking',
        ...base,
        polarity: 'quit',
        tracking: { method: 'counter', target: 10, unit: '', items: [] },
      },
      T0,
    );
    expect((await getHabit(db, 'h1'))?.polarity).toBe('build');
    const quit = await getHabit(db, 'h2');
    expect(quit?.polarity).toBe('quit');
    expect(quit?.tracking.method).toBe('yes_no');
    expect(quit?.tracking.target).toBe(1);
  });

  it('always shows a to-do with the fixed check icon', async () => {
    const db = await createMigratedDb();
    await createTask(db, { id: 't1', title: 'Ship', categoryId: null, dueDate: null, priority: 1, icon: 'fire' }, T0);
    expect((await getTask(db, 't1'))?.icon).toBe(PRODUCT.quests.todoIcon);
  });
});

describe('quest background image', () => {
  it('stores, keeps and clears the image of a habit and a task', async () => {
    const db = await createMigratedDb();
    const habit = {
      id: 'h1',
      title: 'Read',
      categoryId: null,
      weekdaysMask: 127,
      reminderTime: null,
      startLocalDate: d('2026-10-22'),
    };
    await createHabit(db, { ...habit, image: 'lib:forest' }, T0);
    expect((await getHabit(db, 'h1'))?.image).toBe('lib:forest');
    await updateHabit(db, 'h1', { title: 'Read more' }, T0 + 1);
    expect((await getHabit(db, 'h1'))?.image).toBe('lib:forest');
    await updateHabit(db, 'h1', { image: null }, T0 + 2);
    expect((await getHabit(db, 'h1'))?.image).toBeNull();

    await createTask(db, { id: 't1', title: 'Ship', categoryId: null, dueDate: null, priority: 1 }, T0);
    expect((await getTask(db, 't1'))?.image).toBeNull();
    await updateTask(db, 't1', { image: 'file:///docs/objectives/x.jpg' }, T0 + 1);
    expect((await getTask(db, 't1'))?.image).toBe('file:///docs/objectives/x.jpg');
  });
});

describe('settings and app_state repositories', () => {
  it('round-trips JSON values, overwrites and removes', async () => {
    const db = await createMigratedDb();
    expect(await settingsRepo.get(db, 'timer')).toBeNull();
    await settingsRepo.set(db, 'timer', { focusMin: 25, breakMin: 5 }, T0);
    await settingsRepo.set(db, 'timer', { focusMin: 45, breakMin: 10 }, T0 + 1);
    expect(await settingsRepo.get(db, 'timer')).toEqual({ focusMin: 45, breakMin: 10 });
    await appStateRepo.set(db, 'priorityMission', { kind: 'task', id: 't1' }, T0);
    expect(await appStateRepo.get(db, 'priorityMission')).toEqual({ kind: 'task', id: 't1' });
    await appStateRepo.remove(db, 'priorityMission');
    expect(await appStateRepo.get(db, 'priorityMission')).toBeNull();
    expect(await settingsRepo.get(db, 'priorityMission')).toBeNull();
  });
});
