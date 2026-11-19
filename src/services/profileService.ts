import * as FileSystem from 'expo-file-system/legacy';

import { APP_STATE_KEYS, type TutorialStatus } from '../config/appStateKeys';
import { PRODUCT } from '../config/product';
import { SETTINGS_KEYS } from '../config/settingsKeys';
import { createProfile, getProfile, updateProfile, updateProfileWhy, upsertDailyGoal, upsertWeeklyGoal } from '../db/repositories';
import { appStateRepo, settingsRepo } from '../db/repositories/keyValue';
import type { SqlDb } from '../db/SqlDb';
import { defaultWeeklyGoalMin } from '../domain/goals';
import type { DailyGoalDraft } from '../domain/onboardingGoals';
import { onboardingFocusMin } from '../domain/onboardingPlan';
import { toLocalDate, weekStart } from '../domain/time/localDate';
import type { IsoWeekday } from '../domain/types';
import { dataEvents } from './dataEvents';
import type { Clock } from './clock';
import type { IdGenerator } from './ids';

export interface OnboardingInput {
  displayName: string;
  avatarUri: string | null;
  dailyGoals: Record<IsoWeekday, DailyGoalDraft>;
  weeklyGoalMin: number | null;
  /** Default focus length chosen during onboarding; the product default when absent. */
  focusMin?: number;
  /** Short "why" shown on Home; nothing is saved when empty. */
  whySlogan?: string;
  /** Queues the guided tour of Home for the first launch after onboarding. */
  startTutorial?: boolean;
}

export type AvatarCopier = (sourceUri: string) => Promise<string>;

/** Copies a picked image into app storage so temporary URIs never break the avatar. */
export async function copyAvatarToDocuments(sourceUri: string, newId: IdGenerator): Promise<string> {
  const base = FileSystem.documentDirectory;
  if (!base) return sourceUri;
  const dir = `${base}avatars/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const dest = `${dir}${newId()}.jpg`;
  await FileSystem.copyAsync({ from: sourceUri, to: dest });
  return dest;
}

/** Copies a picked image for the home screen background (same durability as avatars). */
export async function copyHomeLandscapeToDocuments(sourceUri: string, newId: IdGenerator): Promise<string> {
  const base = FileSystem.documentDirectory;
  if (!base) return sourceUri;
  const dir = `${base}home/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const dest = `${dir}${newId()}.jpg`;
  await FileSystem.copyAsync({ from: sourceUri, to: dest });
  return dest;
}

/**
 * First-time setup: profile, goal versions (effective today / this week), seed categories, timer
 * defaults. All or nothing.
 */
export async function completeOnboarding(
  db: SqlDb,
  clock: Clock,
  input: OnboardingInput,
  newId: IdGenerator,
  copyAvatar: AvatarCopier = (uri) => copyAvatarToDocuments(uri, newId),
): Promise<void> {
  const now = clock.now();
  const today = toLocalDate(now);
  const avatarUri =
    input.avatarUri === null ? null : await copyAvatar(input.avatarUri).catch(() => null);

  await db.transaction(async (tx) => {
    // Run again when the player goes back from the class reveal and changes an answer: the profile
    // already exists, so it is updated (its start date kept); everything below is an upsert.
    const existing = await getProfile(tx);
    if (existing) {
      await updateProfile(tx, { displayName: input.displayName, avatarUri }, now);
    } else {
      await createProfile(
        tx,
        { displayName: input.displayName, avatarUri, startLocalDate: today },
        now,
      );
    }
    await settingsRepo.set(tx, SETTINGS_KEYS.timerDefaultFocusMin, onboardingFocusMin(input.focusMin), now);
    await settingsRepo.set(tx, SETTINGS_KEYS.timerDefaultBreakMin, PRODUCT.timer.defaultBreakMin, now);

    for (const weekday of [1, 2, 3, 4, 5, 6, 7] as const) {
      const draft = input.dailyGoals[weekday];
      if (draft.kind === 'goal') {
        await upsertDailyGoal(
          tx,
          { id: newId(), weekday, effectiveFrom: today, goalMin: draft.minutes, isRest: false },
          now,
        );
      } else if (draft.kind === 'rest') {
        await upsertDailyGoal(
          tx,
          { id: newId(), weekday, effectiveFrom: today, goalMin: null, isRest: true },
          now,
        );
      } else {
        await upsertDailyGoal(
          tx,
          { id: newId(), weekday, effectiveFrom: today, goalMin: null, isRest: false },
          now,
        );
      }
    }

    await upsertWeeklyGoal(tx, { effectiveFrom: weekStart(today), goalMin: input.weeklyGoalMin }, now);

    const whySlogan = (input.whySlogan ?? '').trim().slice(0, PRODUCT.profile.maxWhySloganLength);
    // On a second run an emptied answer clears the first one.
    if (whySlogan || existing) await updateProfileWhy(tx, { whySlogan, whyDetail: '' }, now);
    if (input.startTutorial) {
      await appStateRepo.set<TutorialStatus>(tx, APP_STATE_KEYS.tutorial, 'pending', now);
    }
  });

  dataEvents.emit('profile', 'goals', 'categories', 'settings');
}

export function defaultOnboardingWeeklyGoalMin(): number {
  return PRODUCT.goals.defaultWeekly === 'sumOfDaily' ? defaultWeeklyGoalMin() : 0;
}

export function validateWhyText(whySlogan: string, whyDetail: string): { ok: true } | { ok: false; message: string } {
  const slogan = whySlogan.trim();
  const detail = whyDetail.trim();
  if (slogan.length > PRODUCT.profile.maxWhySloganLength) {
    return { ok: false, message: `Slogan must be at most ${PRODUCT.profile.maxWhySloganLength} characters.` };
  }
  if (detail.length > PRODUCT.profile.maxWhyDetailLength) {
    return { ok: false, message: `Details must be at most ${PRODUCT.profile.maxWhyDetailLength} characters.` };
  }
  return { ok: true };
}

export async function saveWhy(db: SqlDb, clock: Clock, whySlogan: string, whyDetail: string): Promise<void> {
  const check = validateWhyText(whySlogan, whyDetail);
  if (!check.ok) throw new Error(check.message);
  await updateProfileWhy(db, { whySlogan, whyDetail }, clock.now());
  dataEvents.emit('profile');
}
