import { PRODUCT } from '../config/product';
import type { Category } from './types';
import { levelFromXp } from './xp';

export type CharacterStatId = (typeof PRODUCT.categories.fixed)[number]['stat'];

/** Raw activity of one category, all time or up to a cut-off. */
export interface CategoryActivity {
  /** Sum of the XP of its timer sessions (manual entries earn none, as for the global XP). */
  focusXp: number;
  habitsDone: number;
  tasksDone: number;
}

export interface CategoryStat {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  stat: CharacterStatId;
  xp: number;
  level: number;
  /** 0..1 inside `level`. */
  progress: number;
  /** XP still missing for the next level. */
  xpToNext: number;
  /** Level `PRODUCT.categoryStats.compareDays` days ago, for the dashed outline. */
  previousLevel: number;
}

const EMPTY: CategoryActivity = { focusXp: 0, habitsDone: 0, tasksDone: 0 };
const LEVEL_CONFIG = { perFullMinute: PRODUCT.xp.perFullMinute, levelStepXp: PRODUCT.categoryStats.levelStepXp };

export function statOfCategory(categoryId: string): CharacterStatId | null {
  return PRODUCT.categories.fixed.find((fixed) => fixed.id === categoryId)?.stat ?? null;
}

/** Mixed XP of a category: timer focus XP + a flat amount per ticked habit and finished task. */
export function categoryXp(activity: CategoryActivity): number {
  const { habitDoneXp, taskDoneXp } = PRODUCT.categoryStats;
  return Math.max(0, activity.focusXp) + activity.habitsDone * habitDoneXp + activity.tasksDone * taskDoneXp;
}

/**
 * One stat per visible fixed category, in the categories' order. Levels are lifetime totals, so the
 * one from `compareDays` ago is never higher: the gap is the progress since then.
 */
export function computeCategoryStats(
  categories: readonly Category[],
  now: ReadonlyMap<string, CategoryActivity>,
  before: ReadonlyMap<string, CategoryActivity>,
): CategoryStat[] {
  return categories.flatMap((category) => {
    const stat = statOfCategory(category.id);
    if (!stat || category.archivedAt !== null) return [];
    const xp = categoryXp(now.get(category.id) ?? EMPTY);
    const current = levelFromXp(xp, LEVEL_CONFIG);
    const previous = levelFromXp(categoryXp(before.get(category.id) ?? EMPTY), LEVEL_CONFIG);
    return [
      {
        categoryId: category.id,
        name: category.name,
        icon: category.icon,
        color: category.color,
        stat,
        xp,
        level: current.level,
        progress: current.progress,
        xpToNext: current.xpForNext - current.xpIntoLevel,
        previousLevel: Math.min(previous.level, current.level),
      },
    ];
  });
}

/** Outer ring of the radar: the next multiple of `ringStep` at or above the best level (min one step). */
export function radarScaleMax(levels: readonly number[], step: number = PRODUCT.categoryStats.ringStep): number {
  const top = Math.max(0, ...levels);
  return Math.max(step, Math.ceil(top / step) * step);
}

/**
 * Overall domain score: the mean level of the visible domains now and at the start of the period,
 * so the sheet has one figure like Discipline. Null without any domain.
 */
export function averageLevels(stats: readonly Pick<CategoryStat, 'level' | 'previousLevel'>[]): { current: number; previous: number } | null {
  if (stats.length === 0) return null;
  const mean = (pick: (stat: Pick<CategoryStat, 'level' | 'previousLevel'>) => number) =>
    stats.reduce((sum, stat) => sum + pick(stat), 0) / stats.length;
  return { current: mean((stat) => stat.level), previous: mean((stat) => stat.previousLevel) };
}
