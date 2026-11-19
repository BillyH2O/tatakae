import { PRODUCT } from '../../config/product';
import { characterRadarShape } from '../../ui/components/CharacterRadar';
import { averageLevels, type CategoryActivity, categoryXp, computeCategoryStats, radarScaleMax, statOfCategory } from '../categoryStats';
import type { Category } from '../types';

const fixed: Category[] = PRODUCT.categories.fixed.map((category, index) => ({
  id: category.id,
  name: category.name,
  icon: category.icon,
  color: category.color,
  sortOrder: index,
  archivedAt: null,
}));

const activity = (focusXp: number, habitsDone = 0, tasksDone = 0): CategoryActivity => ({ focusXp, habitsDone, tasksDone });

describe('categoryStats', () => {
  it('maps each fixed category to its stat', () => {
    expect(statOfCategory('health')).toBe('vitality');
    expect(statOfCategory('finances')).toBe('gold');
    expect(statOfCategory('unknown')).toBeNull();
  });

  it('adds timer XP, ticked habits and finished tasks', () => {
    const { habitDoneXp, taskDoneXp } = PRODUCT.categoryStats;
    expect(categoryXp(activity(40, 2, 1))).toBe(40 + 2 * habitDoneXp + taskDoneXp);
    expect(categoryXp(activity(-5))).toBe(0);
  });

  it('starts every visible category at level 1 and leaves hidden ones out', () => {
    const hidden = fixed.map((category) => (category.id === 'home' ? { ...category, archivedAt: 1 } : category));
    const stats = computeCategoryStats(hidden, new Map(), new Map());
    expect(stats).toHaveLength(7);
    expect(stats.every((stat) => stat.level === 1 && stat.previousLevel === 1)).toBe(true);
    expect(stats.map((stat) => stat.categoryId)).not.toContain('home');
  });

  it('compares with the level before the cut-off', () => {
    const step = PRODUCT.categoryStats.levelStepXp;
    // Level 3 needs 3 steps of XP (triangular thresholds), level 2 needs one.
    const now = new Map([['health', activity(3 * step)]]);
    const before = new Map([['health', activity(step)]]);
    const health = computeCategoryStats(fixed, now, before).find((stat) => stat.categoryId === 'health');
    expect(health).toMatchObject({ level: 3, previousLevel: 2, xp: 3 * step });
  });

  it('scales the radar to the next ring above the best level', () => {
    expect(radarScaleMax([1, 1])).toBe(5);
    expect(radarScaleMax([5])).toBe(5);
    expect(radarScaleMax([6, 2])).toBe(10);
  });

  it('draws one vertex per axis, with rings every ring step', () => {
    const shape = characterRadarShape([
      { level: 7, previousLevel: 4 },
      { level: 1, previousLevel: 1 },
      { level: 3, previousLevel: 3 },
    ]);
    expect(shape.max).toBe(10);
    expect(shape.rings).toEqual([5, 10]);
    expect(shape.current).toHaveLength(3);
    // Top axis points straight up; a higher level sits further from the centre.
    expect(shape.current[0]!.y).toBeLessThan(shape.previous[0]!.y);
  });
});

describe('averageLevels', () => {
  it('averages the current and start-of-period levels', () => {
    expect(averageLevels([{ level: 6, previousLevel: 5 }, { level: 8, previousLevel: 8 }])).toEqual({ current: 7, previous: 6.5 });
    expect(averageLevels([])).toBeNull();
  });
});
