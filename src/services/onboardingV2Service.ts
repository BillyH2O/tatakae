import { APP_STATE_KEYS } from '../config/appStateKeys';
import { PRODUCT } from '../config/product';
import { appStateRepo } from '../db/repositories/keyValue';
import type { SqlDb } from '../db/SqlDb';
import type { StarterQuestDraft } from '../domain/onboardingPlan';
import type { Clock } from './clock';
import type { IdGenerator } from './ids';
import { completeOnboarding, type OnboardingInput } from './profileService';
import { archiveHabitQuest, createHabitQuest, updateHabitReminder } from './questService';

const CATEGORY_STYLE = Object.fromEntries(PRODUCT.categories.fixed.map((category) => [category.id, category])) as Record<
  string,
  (typeof PRODUCT.categories.fixed)[number]
>;

/**
 * The v2 run's save: the profile and goals (as the classic run), then one daily quest per fight.
 * Quests are created without a reminder: "same time tomorrow?" is offered once the first fight is
 * won (`firstFightReminder`), so the system prompt never shows before it means something. When the run is
 * forged again (the player went back), the quests of the previous forge are archived first.
 * Returns the ids of the quests created.
 */
export async function forgeOnboardingV2(
  db: SqlDb,
  clock: Clock,
  input: OnboardingInput,
  quests: readonly StarterQuestDraft[],
  previousQuestIds: readonly string[],
  newId: IdGenerator,
): Promise<string[]> {
  await completeOnboarding(db, clock, input, newId);
  for (const id of previousQuestIds) await archiveHabitQuest(db, clock, id);
  const ids: string[] = [];
  for (const quest of quests) {
    const id = newId();
    const style = CATEGORY_STYLE[quest.categoryId];
    await createHabitQuest(
      db,
      clock,
      {
        id,
        title: quest.title,
        color: style?.color,
        icon: style?.icon,
        categoryId: quest.categoryId,
        weekdaysMask: quest.weekdaysMask,
        reminderTime: null,
      },
      newId,
    );
    ids.push(id);
  }
  await appStateRepo.set<string[]>(db, APP_STATE_KEYS.firstFightReminder, ids, clock.now());
  return ids;
}

/** The quests still waiting for the "same time tomorrow?" reminder, or null once it was answered. */
export async function pendingFirstFightReminder(db: SqlDb): Promise<string[] | null> {
  const ids = await appStateRepo.get<string[]>(db, APP_STATE_KEYS.firstFightReminder);
  return ids && ids.length > 0 ? ids : null;
}

/**
 * Answers the offer once and for all: with a time, the starter quests remind the player at that
 * hour on training days (asking the notification permission in context); with null, nothing is set.
 */
export async function answerFirstFightReminder(db: SqlDb, clock: Clock, reminderTime: string | null): Promise<void> {
  const ids = await pendingFirstFightReminder(db);
  await appStateRepo.remove(db, APP_STATE_KEYS.firstFightReminder);
  if (ids && reminderTime) await enableStarterReminders(db, clock, ids, reminderTime);
}

/** Turns the reminder on for the run's quests (asks the notification permission in context). */
export async function enableStarterReminders(
  db: SqlDb,
  clock: Clock,
  questIds: readonly string[],
  reminderTime: string,
): Promise<void> {
  for (const id of questIds) await updateHabitReminder(db, clock, id, reminderTime);
}
