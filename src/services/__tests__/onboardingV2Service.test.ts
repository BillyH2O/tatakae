/** @jest-environment node */
import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { appStateRepo } from '../../db/repositories/keyValue';
import { dailyGoalsFromPace, starterQuestDrafts } from '../../domain/onboardingPlan';
import { createMigratedDb, T0 } from '../../test/factories';
import { createFakeClock, createSequentialIds } from '../../test/fakeClock';
import { answerFirstFightReminder, forgeOnboardingV2, pendingFirstFightReminder } from '../onboardingV2Service';

async function forged() {
  const db = await createMigratedDb(T0);
  const clock = createFakeClock(T0);
  const ids = await forgeOnboardingV2(
    db,
    clock,
    { displayName: 'Leo', avatarUri: null, dailyGoals: dailyGoalsFromPace(25, [7]), weeklyGoalMin: 150, focusMin: 25 },
    starterQuestDrafts(['learning', 'health'], [7], (id) => `Quest ${id}`),
    [],
    createSequentialIds(),
  );
  return { db, clock, ids };
}

describe('first fight reminder', () => {
  it('waits for the first fight with the quests the forge created', async () => {
    const { db, ids } = await forged();
    expect(ids).toHaveLength(2);
    expect(await pendingFirstFightReminder(db)).toEqual(ids);
  });

  it('is asked once: "not now" clears it without a reminder', async () => {
    const { db, clock } = await forged();
    await answerFirstFightReminder(db, clock, null);
    expect(await pendingFirstFightReminder(db)).toBeNull();
    expect(await appStateRepo.get(db, APP_STATE_KEYS.firstFightReminder)).toBeNull();
    const reminders = await db.all<{ reminder_time: string | null }>('SELECT reminder_time FROM habits');
    expect(reminders.every((row) => row.reminder_time === null)).toBe(true);
  });
});
