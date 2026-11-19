/** @jest-environment node */
import { asLocalDate as d } from '../../domain/time/localDate';
import { defaultDailyGoalDrafts } from '../../domain/onboardingGoals';
import { getProfile, listCategories, listDailyGoalVersions, listWeeklyGoalVersions } from '../../db/repositories';
import { appStateRepo, settingsRepo } from '../../db/repositories/keyValue';
import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { PRODUCT } from '../../config/product';
import { SETTINGS_KEYS } from '../../config/settingsKeys';
import { createMigratedDb, T0 } from '../../test/factories';
import { createFakeClock, createSequentialIds } from '../../test/fakeClock';
import { completeOnboarding } from '../profileService';

describe('completeOnboarding', () => {
  it('creates profile, goals, categories and timer defaults atomically', async () => {
    const db = await createMigratedDb(T0);
    await completeOnboarding(
      db,
      createFakeClock(T0),
      {
        displayName: '  Kaizen  ',
        avatarUri: null,
        dailyGoals: defaultDailyGoalDrafts(),
        weeklyGoalMin: 660,
      },
      createSequentialIds(),
      async (uri) => uri,
    );

    expect(await getProfile(db)).toMatchObject({
      displayName: 'Kaizen',
      avatarUri: null,
      startLocalDate: d('2026-10-22'),
    });
    // Categories are fixed by migration 024; onboarding does not add any.
    expect((await listCategories(db)).map((c) => c.id)).toEqual(PRODUCT.categories.fixed.map((c) => c.id));
    const daily = await listDailyGoalVersions(db);
    expect(daily.filter((v) => v.weekday === 4 && v.effectiveFrom === '2026-10-22')).toEqual([
      expect.objectContaining({ goalMin: 120, isRest: false }),
    ]);
    const weekly = await listWeeklyGoalVersions(db);
    expect(weekly.some((v) => v.effectiveFrom === '2026-10-19' && v.goalMin === 660)).toBe(true);
  });

  it('saves the chosen focus length, the why and queues the guided tour', async () => {
    const db = await createMigratedDb(T0);
    await completeOnboarding(
      db,
      createFakeClock(T0),
      {
        displayName: 'Kaizen',
        avatarUri: null,
        dailyGoals: defaultDailyGoalDrafts(),
        weeklyGoalMin: 660,
        focusMin: 45,
        whySlogan: '  For the version of me who finishes things  ',
        startTutorial: true,
      },
      createSequentialIds(),
      async (uri) => uri,
    );

    expect(await settingsRepo.get(db, SETTINGS_KEYS.timerDefaultFocusMin)).toBe(45);
    expect((await getProfile(db))?.whySlogan).toBe('For the version of me who finishes things');
    expect(await appStateRepo.get(db, APP_STATE_KEYS.tutorial)).toBe('pending');
  });

  it('saves again over the first run when the player goes back and changes an answer', async () => {
    const db = await createMigratedDb(T0);
    const run = (displayName: string, whySlogan: string, weeklyGoalMin: number) =>
      completeOnboarding(
        db,
        createFakeClock(T0),
        { displayName, avatarUri: null, dailyGoals: defaultDailyGoalDrafts(), weeklyGoalMin, whySlogan },
        createSequentialIds(),
        async (uri) => uri,
      );
    await run('Kaizen', 'Finish things', 660);
    await run('Musashi', '', 420);

    expect(await getProfile(db)).toMatchObject({ displayName: 'Musashi', whySlogan: '', startLocalDate: d('2026-10-22') });
    const weekly = await listWeeklyGoalVersions(db);
    expect(weekly.filter((v) => v.effectiveFrom === '2026-10-19').map((v) => v.goalMin)).toEqual([420]);
  });

  it('keeps the product defaults when the optional answers are missing', async () => {
    const db = await createMigratedDb(T0);
    await completeOnboarding(
      db,
      createFakeClock(T0),
      { displayName: 'Kaizen', avatarUri: null, dailyGoals: defaultDailyGoalDrafts(), weeklyGoalMin: 660 },
      createSequentialIds(),
      async (uri) => uri,
    );

    expect(await settingsRepo.get(db, SETTINGS_KEYS.timerDefaultFocusMin)).toBe(PRODUCT.timer.defaultFocusMin);
    expect((await getProfile(db))?.whySlogan).toBe('');
    expect(await appStateRepo.get(db, APP_STATE_KEYS.tutorial)).toBeNull();
  });
});
