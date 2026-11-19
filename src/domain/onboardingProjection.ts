import { DISCIPLINE_AXES, type DisciplineAxisId } from './discipline';
import { projectLevels, weeklyMinutesFromPace, type FightId, type FoeId } from './onboardingPlan';
import type { IsoWeekday } from './types';

/**
 * The "before / after" pages of onboarding: the discipline pentagon and six score cards on the
 * player's life today (from their answers, against the average player), then the same after
 * `PROJECTION_WEEKS` weeks at the pace they chose.
 * Illustration only: nothing here is saved or counted; level and focus follow the real XP rules.
 */

export const PROJECTION_WEEKS = 8;
const DAYS = PROJECTION_WEEKS * 7;
/** Waking hours a day: the scale of the phone card. */
const WAKING_MIN = 16 * 60;

/**
 * HYPOTHÈSE PRODUIT — modifiable : discipline (0..100) prêtée au joueur « avant », tirée de ses
 * réponses. Le temps d'écran donne la base (0 min → `BASE_MAX`, `SCREEN_FLOOR_MIN` et plus →
 * `BASE_MIN`), chaque axe s'en écarte un peu, et l'axe le plus faible suit l'ennemi choisi.
 */
const BASE_MAX = 80;
const BASE_MIN = 20;
const SCREEN_FLOOR_MIN = 600;
const AXIS_OFFSET: Readonly<Record<DisciplineAxisId, number>> = {
  focus: 0,
  habits: -4,
  missions: 3,
  regularity: -6,
  followThrough: 7,
};
/** The foe's axis keeps this share of the base. */
const WEAKEST_SHARE = 0.35;
const WEAKEST_AXIS: Readonly<Record<FoeId, DisciplineAxisId>> = {
  phone: 'focus',
  delay: 'followThrough',
  energy: 'habits',
  quit: 'regularity',
  start: 'missions',
};
/**
 * HYPOTHÈSE PRODUIT — modifiable : le joueur « moyen » auquel on compare, environ 4 h de téléphone
 * par jour (ordre de grandeur des études publiques), le téléphone pour ennemi.
 */
export const AVERAGE_SCREEN_MIN = 240;
const AVERAGE_FOE: FoeId = 'phone';
/** HYPOTHÈSE PRODUIT — modifiable : où un plan tenu 8 semaines mène, et le gain minimum par axe. */
const AFTER_DISCIPLINE: Readonly<Record<DisciplineAxisId, number>> = {
  focus: 88,
  habits: 82,
  missions: 76,
  regularity: 92,
  followThrough: 85,
};
const AFTER_MIN_GAIN = 15;
const AFTER_CAP = 98;

const clampScore = (value: number) => Math.round(Math.min(100, Math.max(0, value)));

/** The five discipline axes today, from the screen time and the foe the player gave. */
export function beforeAxes(screenMin: number, foe: FoeId | null): Record<DisciplineAxisId, number> {
  const screen = Math.min(SCREEN_FLOOR_MIN, Math.max(0, screenMin));
  const base = BASE_MIN + (BASE_MAX - BASE_MIN) * (1 - screen / SCREEN_FLOOR_MIN);
  const weakest = WEAKEST_AXIS[foe ?? 'phone'];
  const axes = {} as Record<DisciplineAxisId, number>;
  for (const id of DISCIPLINE_AXES) {
    axes[id] = clampScore(id === weakest ? base * WEAKEST_SHARE : base + AXIS_OFFSET[id]);
  }
  return axes;
}

/** The same axes after the plan: the target, and always at least `AFTER_MIN_GAIN` better. */
export function afterAxes(before: Readonly<Record<DisciplineAxisId, number>>): Record<DisciplineAxisId, number> {
  const axes = {} as Record<DisciplineAxisId, number>;
  for (const id of DISCIPLINE_AXES) {
    axes[id] = clampScore(Math.min(AFTER_CAP, Math.max(AFTER_DISCIPLINE[id], before[id] + AFTER_MIN_GAIN)));
  }
  return axes;
}

/**
 * Share of the daily goal reached on day `index` of a life without a plan, by foe: the phone
 * scatters short bursts, delay crams some weekends, low energy gives little, quitting starts strong
 * then stops, not knowing where to start gives almost nothing.
 */
function beforeShare(foe: FoeId, index: number): number {
  const week = Math.floor(index / 7);
  const weekday = index % 7; // 0 = Monday
  switch (foe) {
    case 'phone':
      return index % 5 === 2 ? 0.3 : index % 11 === 7 ? 0.55 : 0;
    case 'delay':
      return weekday >= 5 && week % 2 === 1 ? (weekday === 6 ? 0.85 : 0.5) : 0;
    case 'energy':
      return index % 4 === 1 ? 0.25 : 0;
    case 'quit':
      if (week === 0) return weekday < 5 ? 1 : 0;
      if (week === 1) return weekday < 2 ? 0.6 : 0;
      return index === 30 ? 0.4 : 0;
    case 'start':
      return index % 13 === 6 ? 0.2 : 0;
  }
}

export interface ProjectionInput {
  /** Daily screen time the player gave, in minutes. */
  screenMin: number;
  /** Daily focus they chose, in minutes. */
  paceMin: number;
  restDays: readonly IsoWeekday[];
  /** Domains the player fights for (kept for the callers; not used by the projection). */
  fights: readonly FightId[];
  foe: FoeId | null;
}

export interface ProjectionSnapshot {
  /** The five discipline axes, 0..100 (the radar). */
  axes: Record<DisciplineAxisId, number>;
  /** Mean of the discipline axes, 0..100. */
  discipline: number;
  screenMinPerDay: number;
  focusMinPerWeek: number;
  /** Discipline axes shown on their own, 0..100. */
  regularity: number;
  /** Missions axis: tasks planned and done. */
  organisation: number;
  level: number;
}

const mean = (values: Readonly<Record<DisciplineAxisId, number>>) => {
  const list = Object.values(values);
  return Math.round(list.reduce((sum, value) => sum + value, 0) / list.length);
};

function fromAxes(values: Record<DisciplineAxisId, number>) {
  return { axes: values, discipline: mean(values), regularity: values.regularity, organisation: values.missions };
}

/** Life today: no plan, a few scattered sessions shaped by the foe, the phone time the player gave. */
export function beforeSnapshot({ screenMin, paceMin, foe }: ProjectionInput): ProjectionSnapshot {
  const enemy = foe ?? 'phone';
  let focusTotal = 0;
  for (let index = 0; index < DAYS; index += 1) focusTotal += beforeShare(enemy, index) * paceMin;
  return {
    ...fromAxes(beforeAxes(screenMin, enemy)),
    screenMinPerDay: Math.max(0, Math.round(screenMin)),
    focusMinPerWeek: Math.round(focusTotal / PROJECTION_WEEKS),
    level: 1,
  };
}

/** The same cards after the plan kept for `PROJECTION_WEEKS` weeks, the phone sealed during focus. */
export function afterSnapshot({ screenMin, paceMin, restDays, foe }: ProjectionInput): ProjectionSnapshot {
  const weekly = weeklyMinutesFromPace(paceMin, restDays);
  const end = projectLevels(paceMin, restDays, PROJECTION_WEEKS)[PROJECTION_WEEKS];
  return {
    ...fromAxes(afterAxes(beforeAxes(screenMin, foe))),
    screenMinPerDay: Math.max(0, Math.round(screenMin - weekly / 7)),
    focusMinPerWeek: weekly,
    level: end?.level ?? 1,
  };
}

/** Phone time sealed by the blocker over a year at this pace, in hours. */
export function hoursReclaimedPerYear(paceMin: number, restDays: readonly IsoWeekday[]): number {
  return Math.round((weeklyMinutesFromPace(paceMin, restDays) * 52) / 60);
}

/** The "after" cards while they count up from the "before" ones (`t` 0..1). */
export function blendSnapshots(before: ProjectionSnapshot, after: ProjectionSnapshot, t: number): ProjectionSnapshot {
  const k = Math.min(1, Math.max(0, t));
  const at = (key: Exclude<keyof ProjectionSnapshot, 'axes'>) => Math.round(before[key] + (after[key] - before[key]) * k);
  const axes = {} as Record<DisciplineAxisId, number>;
  for (const id of DISCIPLINE_AXES) axes[id] = Math.round(before.axes[id] + (after.axes[id] - before.axes[id]) * k);
  return {
    axes,
    discipline: at('discipline'),
    screenMinPerDay: at('screenMinPerDay'),
    focusMinPerWeek: at('focusMinPerWeek'),
    regularity: at('regularity'),
    organisation: at('organisation'),
    level: at('level'),
  };
}

/** Discipline of the average player we compare with (same rules, `AVERAGE_SCREEN_MIN`). */
export const AVERAGE_DISCIPLINE = mean(beforeAxes(AVERAGE_SCREEN_MIN, AVERAGE_FOE));

export interface ProjectionVerdict {
  /** Good news when the player is above the average today, bad news otherwise. */
  kind: 'good' | 'bad';
  discipline: number;
  average: number;
  /** Discipline axes of the average player, for the dashed outline. */
  averageAxes: Record<DisciplineAxisId, number>;
}

export function projectionVerdict(before: ProjectionSnapshot): ProjectionVerdict {
  return {
    kind: before.discipline > AVERAGE_DISCIPLINE ? 'good' : 'bad',
    discipline: before.discipline,
    average: AVERAGE_DISCIPLINE,
    averageAxes: beforeAxes(AVERAGE_SCREEN_MIN, AVERAGE_FOE),
  };
}

export const PROJECTION_CARDS = ['discipline', 'phone', 'focus', 'regularity', 'organisation', 'level'] as const;
export type ProjectionCardId = (typeof PROJECTION_CARDS)[number];

/**
 * How full each card's bar is (0..1): scores on 100, the phone on the waking day, focus on the
 * weekly goal, the level on the level reached after the plan.
 */
export function cardFill(
  id: ProjectionCardId,
  snapshot: ProjectionSnapshot,
  scale: { weeklyGoalMin: number; maxLevel: number },
): number {
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  switch (id) {
    case 'discipline':
      return clamp(snapshot.discipline / 100);
    case 'phone':
      return clamp(snapshot.screenMinPerDay / WAKING_MIN);
    case 'focus':
      return clamp(snapshot.focusMinPerWeek / Math.max(1, scale.weeklyGoalMin));
    case 'regularity':
      return clamp(snapshot.regularity / 100);
    case 'organisation':
      return clamp(snapshot.organisation / 100);
    case 'level':
      return clamp(snapshot.level / Math.max(1, scale.maxLevel));
  }
}
