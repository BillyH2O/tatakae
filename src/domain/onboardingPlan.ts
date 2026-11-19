import { PRODUCT } from '../config/product';
import type { CategoryStat } from './categoryStats';
import { maskFromWeekdays } from './habits';
import type { DailyGoalDraft } from './onboardingGoals';
import { levelFromXp, xpForFocusedSec } from './xp';
import type { IsoWeekday } from './types';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** What the player fights for: the fixed domains (`PRODUCT.categories.fixed`), several answers. */
export type FightId = (typeof PRODUCT.categories.fixed)[number]['id'];
export const FIGHTS: readonly FightId[] = PRODUCT.categories.fixed.map((category) => category.id);

export const DEFAULT_PACE_MIN = PRODUCT.onboarding.pace.defaultMin;
export const DEFAULT_REST_DAYS: readonly IsoWeekday[] = [7];

/** The domain of the first quest: the first one picked. */
export function categoryForFights(fights: readonly FightId[]): FightId {
  return fights[0] ?? 'learning';
}

/** One daily goal draft per weekday: the same pace every training day, rest on the others. */
export function dailyGoalsFromPace(
  minutes: number,
  restDays: readonly IsoWeekday[],
): Record<IsoWeekday, DailyGoalDraft> {
  const out = {} as Record<IsoWeekday, DailyGoalDraft>;
  for (const weekday of WEEKDAYS) {
    out[weekday] = restDays.includes(weekday) ? { kind: 'rest' } : { kind: 'goal', minutes };
  }
  return out;
}

export function weeklyMinutesFromPace(minutes: number, restDays: readonly IsoWeekday[]): number {
  return minutes * trainingDayCount(restDays);
}

export function trainingDayCount(restDays: readonly IsoWeekday[]): number {
  return trainingWeekdays(restDays).length;
}

/** Weekdays that are not rest days, Monday first. */
export function trainingWeekdays(restDays: readonly IsoWeekday[]): IsoWeekday[] {
  return WEEKDAYS.filter((weekday) => !restDays.includes(weekday));
}

/** Flips a weekday between training and rest. The last training day cannot be turned off. */
export function toggleRestDay(restDays: readonly IsoWeekday[], weekday: IsoWeekday): readonly IsoWeekday[] {
  if (restDays.includes(weekday)) return restDays.filter((day) => day !== weekday);
  const next = [...restDays, weekday];
  return trainingDayCount(next) === 0 ? restDays : next;
}

/** What pulls the player away most. Drives the insight shown on the class reveal. */
export const FOES = ['phone', 'delay', 'energy', 'quit', 'start'] as const;
export type FoeId = (typeof FOES)[number];

/** Moment of the day the player fights best. Sets the reminder of the first daily quest. */
export const MOMENTS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type MomentId = (typeof MOMENTS)[number];

/** RPG class revealed from the fights: the class of the first domain picked. */
export type HeroClassId = 'scholar' | 'artisan' | 'sage' | 'warrior';

const CLASS_BY_FIGHT: Record<FightId, HeroClassId> = {
  health: 'warrior',
  learning: 'scholar',
  work: 'artisan',
  relationships: 'sage',
  creativity: 'artisan',
  mind: 'sage',
  finances: 'artisan',
  home: 'warrior',
};

export function heroClassForFights(fights: readonly FightId[]): HeroClassId {
  return CLASS_BY_FIGHT[categoryForFights(fights)];
}

export function reminderTimeForMoment(id: MomentId): string {
  return PRODUCT.onboarding.reminderTimes[id];
}

/** "Same time tomorrow": the hour a fight started, on the nearest 5 minutes, as a reminder time (HH:MM). */
export function reminderTimeAt(hour: number, minute: number): string {
  const total = (Math.round((hour * 60 + minute) / 5) * 5) % (24 * 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * Adds or removes a fight. A new one is ignored once the limit is reached, so the player has to
 * drop a choice before picking another.
 */
export function toggleFight(fights: readonly FightId[], id: FightId): readonly FightId[] {
  if (fights.includes(id)) return fights.filter((fight) => fight !== id);
  if (fights.length >= PRODUCT.onboarding.maxFights) return fights;
  return [...fights, id];
}

/** Days of a year spent on the phone at `minutesPerDay` (rounded), for "that's N days a year". */
export function screenDaysPerYear(minutesPerDay: number): number {
  if (!Number.isFinite(minutesPerDay) || minutesPerDay <= 0) return 0;
  return Math.round((minutesPerDay * 365) / (60 * 24));
}

/**
 * Whole years of the player's life spent on the phone at `minutesPerDay`, every day for the
 * `yearsAhead` years to come ("your phone takes N years of your life"). At least 1 once there is
 * any screen time, so the line never reads "0 years".
 */
export function screenYearsOfLife(
  minutesPerDay: number,
  yearsAhead: number = PRODUCT.onboarding.v2.lifeYearsAhead,
): number {
  if (!Number.isFinite(minutesPerDay) || minutesPerDay <= 0) return 0;
  return Math.max(1, Math.round((minutesPerDay / (24 * 60)) * yearsAhead));
}

/**
 * The character radar after `weeks` of keeping the plan: the focus minutes shared between the
 * fights picked, plus their daily quest ticked on every training day, levelled with the real
 * domain rules (`PRODUCT.categoryStats`). Domains not picked stay at level 1. `t` (0..1) scales the
 * XP, so the radar can grow from today (`previousLevel`) to the end of the projection.
 */
export function projectFightStats(
  fights: readonly FightId[],
  paceMin: number,
  restDays: readonly IsoWeekday[],
  weeks: number,
  t = 1,
): CategoryStat[] {
  const config = { perFullMinute: PRODUCT.xp.perFullMinute, levelStepXp: PRODUCT.categoryStats.levelStepXp };
  const picked = fights.length > 0 ? fights : [categoryForFights(fights)];
  const share = picked.length > 0 ? (weeklyMinutesFromPace(paceMin, restDays) * Math.max(0, weeks)) / picked.length : 0;
  const ticks = trainingDayCount(restDays) * Math.max(0, weeks);
  const fightXp = Math.floor(share) * PRODUCT.xp.perFullMinute + ticks * PRODUCT.categoryStats.habitDoneXp;
  const scale = Math.min(1, Math.max(0, t));
  return PRODUCT.categories.fixed.map((category) => {
    const xp = picked.includes(category.id) ? fightXp * scale : 0;
    const { level, progress, xpForNext, xpIntoLevel } = levelFromXp(xp, config);
    return {
      categoryId: category.id,
      name: category.name,
      icon: category.icon,
      color: category.color,
      stat: category.stat,
      xp,
      level: level + progress,
      progress,
      xpToNext: xpForNext - xpIntoLevel,
      previousLevel: 1,
    };
  });
}

/** Keeps an onboarding focus length inside the timer bounds and on its step. */
export function onboardingFocusMin(minutes: number | undefined): number {
  const { defaultFocusMin, minFocusMin, maxFocusMin, customStepMin } = PRODUCT.timer;
  if (minutes === undefined || !Number.isFinite(minutes)) return defaultFocusMin;
  const stepped = Math.round(minutes / customStepMin) * customStepMin;
  return Math.min(maxFocusMin, Math.max(minFocusMin, stepped));
}

/** A daily quest created from one fight at the end of the v2 run. */
export interface StarterQuestDraft {
  categoryId: FightId;
  title: string;
  /** Every training day. */
  weekdaysMask: number;
}

/**
 * One daily quest per fight picked (in the order picked), on every training day. With no fight, a
 * single quest in the default domain, so the player never lands on an empty board.
 */
export function starterQuestDrafts(
  fights: readonly FightId[],
  restDays: readonly IsoWeekday[],
  titleFor: (id: FightId) => string,
): StarterQuestDraft[] {
  const weekdaysMask = maskFromWeekdays(trainingWeekdays(restDays));
  const picked = fights.length > 0 ? fights : [categoryForFights(fights)];
  return picked.map((categoryId) => ({ categoryId, title: titleFor(categoryId), weekdaysMask }));
}

export interface LevelProjectionPoint {
  week: number;
  focusMin: number;
  level: number;
  /** 0..1 inside `level`, for a smooth curve. */
  progress: number;
}

/**
 * Level reached week after week if the plan is kept, from the real XP rules (`PRODUCT.xp`).
 * Week 0 is today, before any session.
 */
export function projectLevels(
  paceMin: number,
  restDays: readonly IsoWeekday[],
  weeks: number,
): LevelProjectionPoint[] {
  const weekly = weeklyMinutesFromPace(paceMin, restDays);
  return Array.from({ length: Math.max(0, Math.floor(weeks)) + 1 }, (_, week) => {
    const focusMin = weekly * week;
    const { level, progress } = levelFromXp(xpForFocusedSec(focusMin * 60));
    return { week, focusMin, level, progress };
  });
}
