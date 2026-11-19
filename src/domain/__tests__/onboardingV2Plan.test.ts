import { PRODUCT } from '../../config/product';
import { projectFightStats, reminderTimeAt, screenYearsOfLife } from '../onboardingPlan';

describe('onboarding v2 plan', () => {
  it('turns daily screen time into whole years of life', () => {
    expect(screenYearsOfLife(0)).toBe(0);
    expect(screenYearsOfLife(-5)).toBe(0);
    expect(screenYearsOfLife(240, 60)).toBe(10);
    expect(screenYearsOfLife(480, 60)).toBe(20);
    // Never "0 years" once there is screen time.
    expect(screenYearsOfLife(5, 60)).toBe(1);
  });

  it('starts small: the recommended pace is one of the choices', () => {
    expect(PRODUCT.onboarding.v2.paceChoicesMin).toContain(PRODUCT.onboarding.v2.recommendedPaceMin);
  });

  it('grows only the fights picked, from level 1', () => {
    const stats = projectFightStats(['learning'], 25, [7], 8);
    const learning = stats.find((stat) => stat.categoryId === 'learning')!;
    const health = stats.find((stat) => stat.categoryId === 'health')!;
    expect(stats).toHaveLength(PRODUCT.categories.fixed.length);
    expect(health.level).toBe(1);
    expect(learning.previousLevel).toBe(1);
    expect(learning.level).toBeGreaterThan(5);
  });

  it('shares the focus between the fights and grows with t', () => {
    const one = projectFightStats(['work'], 25, [7], 8).find((stat) => stat.categoryId === 'work')!;
    const three = projectFightStats(['work', 'mind', 'home'], 25, [7], 8).find((stat) => stat.categoryId === 'work')!;
    expect(three.level).toBeLessThan(one.level);
    const start = projectFightStats(['work'], 25, [7], 8, 0).find((stat) => stat.categoryId === 'work')!;
    expect(start.level).toBe(1);
  });

  it('rounds a start time to the nearest 5 minutes', () => {
    expect(reminderTimeAt(19, 2)).toBe('19:00');
    expect(reminderTimeAt(7, 58)).toBe('08:00');
    expect(reminderTimeAt(23, 59)).toBe('00:00');
    expect(reminderTimeAt(9, 33)).toBe('09:35');
  });
});
