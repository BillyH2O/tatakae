import { PRODUCT } from '../config/product';
import type { RadarAxisResult } from './radar';

/**
 * Discipline: how well the player kept their own commitments over the selected Stats period
 * (PRODUCT_SPEC §7). Five axes out of 100: focus time vs daily goals, habits ticked, missions done, goal days hit
 * and countdowns taken to the end. An axis with nothing to measure is null (never a fake 0) and
 * stays out of the overall score.
 */
export type DisciplineAxisId = 'focus' | 'habits' | 'missions' | 'regularity' | 'followThrough';

export const DISCIPLINE_AXES: readonly DisciplineAxisId[] = ['focus', 'habits', 'missions', 'regularity', 'followThrough'];

export interface DoneOfPlanned {
  done: number;
  planned: number;
}

export interface DisciplineAxis {
  axis: DisciplineAxisId;
  /** 0..100, or null without data. */
  value: number | null;
  /** Same axis over the previous period, for the dashed outline. */
  previous: number | null;
  /** Focus-based axes keep their radar detail (sample line, today in progress). */
  source: RadarAxisResult | null;
  /** Habits and missions: what the ratio is made of. */
  counts: DoneOfPlanned | null;
}

export interface DisciplineResult {
  axes: DisciplineAxis[];
  /** Mean of the axes that have data; null when none has. */
  score: number | null;
  previousScore: number | null;
}

export interface DisciplineWindow {
  /** `computeRadar` over the window (endurance, mental and consistency are used). */
  radar: readonly RadarAxisResult[];
  habits: DoneOfPlanned;
  missions: DoneOfPlanned;
}

const MAX = 100;

export function ratioScore(counts: DoneOfPlanned): number | null {
  if (counts.planned <= 0) return null;
  return Math.min(MAX, (Math.max(0, counts.done) / counts.planned) * MAX);
}

/**
 * Today still in progress: what is already done counts, what is still open does not (it is not a
 * miss yet). `past` covers the window up to yesterday.
 */
export function withTodayDone(past: DoneOfPlanned, today: DoneOfPlanned): DoneOfPlanned {
  return { done: past.done + today.done, planned: past.planned + today.done };
}

export function meanScore(values: readonly (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0) / known.length;
}

function windowValues(window: DisciplineWindow): Record<DisciplineAxisId, { value: number | null; source: RadarAxisResult | null }> {
  const pick = (id: RadarAxisResult['axis']) => window.radar.find((axis) => axis.axis === id) ?? null;
  const endurance = pick('endurance');
  const consistency = pick('consistency');
  const mental = pick('mental');
  return {
    focus: { value: endurance?.value ?? null, source: endurance },
    habits: { value: ratioScore(window.habits), source: null },
    missions: { value: ratioScore(window.missions), source: null },
    regularity: { value: consistency?.value ?? null, source: consistency },
    followThrough: { value: mental?.value ?? null, source: mental },
  };
}

/** `previous` is null when there is no fair period to compare with (before the first day of use). */
export function computeDiscipline(current: DisciplineWindow, previous: DisciplineWindow | null): DisciplineResult {
  const now = windowValues(current);
  const before = previous ? windowValues(previous) : null;
  const axes = DISCIPLINE_AXES.map((axis) => ({
    axis,
    value: now[axis].value,
    previous: before ? before[axis].value : null,
    source: now[axis].source,
    counts: axis === 'habits' ? current.habits : axis === 'missions' ? current.missions : null,
  }));
  return {
    axes,
    score: meanScore(axes.map((axis) => axis.value)),
    previousScore: meanScore(axes.map((axis) => axis.previous)),
  };
}

/**
 * The axis to work on: the lowest one that has data, only when it is under the weak threshold
 * (ties keep the axis order). Null when every measured axis is fine or nothing is measured.
 */
export function weakestAxis(
  result: DisciplineResult,
  threshold: number = PRODUCT.discipline.weakThreshold,
): DisciplineAxis | null {
  let weakest: DisciplineAxis | null = null;
  for (const axis of result.axes) {
    if (axis.value === null) continue;
    if (!weakest || axis.value < (weakest.value ?? Infinity)) weakest = axis;
  }
  return weakest && weakest.value !== null && weakest.value < threshold ? weakest : null;
}
