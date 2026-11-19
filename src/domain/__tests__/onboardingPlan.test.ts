import { PRODUCT } from '../../config/product';
import {
  FIGHTS,
  MOMENTS,
  dailyGoalsFromPace,
  heroClassForFights,
  onboardingFocusMin,
  projectLevels,
  screenDaysPerYear,
  reminderTimeForMoment,
  categoryForFights,
  toggleRestDay,
  toggleFight,
  trainingDayCount,
  trainingWeekdays,
  weeklyMinutesFromPace,
} from '../onboardingPlan';
import { parseReminderTime } from '../notifications';

describe('onboardingPlan', () => {
  it('offers every fixed domain as a fight, the first pick giving the quest its domain', () => {
    expect(FIGHTS).toEqual(PRODUCT.categories.fixed.map((category) => category.id));
    expect(categoryForFights(['mind', 'health'])).toBe('mind');
  });

  it('builds a goal on training days and rest on the others', () => {
    const goals = dailyGoalsFromPace(60, [6, 7]);
    expect(goals[1]).toEqual({ kind: 'goal', minutes: 60 });
    expect(goals[5]).toEqual({ kind: 'goal', minutes: 60 });
    expect(goals[6]).toEqual({ kind: 'rest' });
    expect(goals[7]).toEqual({ kind: 'rest' });
  });

  it('computes the weekly total from the training days', () => {
    expect(weeklyMinutesFromPace(60, [7])).toBe(360);
    expect(weeklyMinutesFromPace(30, [])).toBe(210);
    expect(trainingDayCount([1, 2])).toBe(5);
    expect(trainingWeekdays([6, 7])).toEqual([1, 2, 3, 4, 5]);
  });

  it('toggles rest days', () => {
    expect(toggleRestDay([7], 1)).toEqual([7, 1]);
    expect(toggleRestDay([7, 1], 7)).toEqual([1]);
  });

  it('never removes the last training day', () => {
    const allButMonday = [2, 3, 4, 5, 6, 7] as const;
    expect(toggleRestDay(allButMonday, 1)).toEqual(allButMonday);
  });

  it('keeps at most the configured number of fights', () => {
    const three = toggleFight(toggleFight(toggleFight([], 'health'), 'mind'), 'work');
    expect(three).toEqual(['health', 'mind', 'work']);
    expect(PRODUCT.onboarding.maxFights).toBe(3);
    expect(toggleFight(three, 'home')).toEqual(three);
    expect(toggleFight(three, 'mind')).toEqual(['health', 'work']);
  });

  it('turns daily screen time into days a year', () => {
    expect(screenDaysPerYear(240)).toBe(61);
    expect(screenDaysPerYear(60)).toBe(15);
    expect(screenDaysPerYear(0)).toBe(0);
    expect(screenDaysPerYear(Number.NaN)).toBe(0);
  });

  it('starts both sliders inside their bounds and on their step', () => {
    for (const range of [PRODUCT.onboarding.pace, PRODUCT.onboarding.screenTime]) {
      expect(range.defaultMin).toBeGreaterThanOrEqual(range.minMin);
      expect(range.defaultMin).toBeLessThanOrEqual(range.maxMin);
      expect(range.defaultMin % range.stepMin).toBe(0);
    }
  });

  it('gives every fight a class and every moment a valid reminder time', () => {
    expect(heroClassForFights(['learning', 'health'])).toBe('scholar');
    expect(new Set(FIGHTS.map((id) => heroClassForFights([id])))).toEqual(new Set(['scholar', 'artisan', 'sage', 'warrior']));
    for (const moment of MOMENTS) {
      expect(parseReminderTime(reminderTimeForMoment(moment))).not.toBeNull();
    }
  });

  it('plans sessions the timer can run', () => {
    expect(PRODUCT.onboarding.defaultFocusSpanMin).toBeGreaterThanOrEqual(PRODUCT.timer.minFocusMin);
    expect(PRODUCT.onboarding.defaultFocusSpanMin).toBeLessThanOrEqual(PRODUCT.timer.maxFocusMin);
  });

  it('keeps the chosen focus length inside the timer bounds', () => {
    expect(onboardingFocusMin(undefined)).toBe(PRODUCT.timer.defaultFocusMin);
    expect(onboardingFocusMin(25)).toBe(25);
    expect(onboardingFocusMin(1)).toBe(PRODUCT.timer.minFocusMin);
    expect(onboardingFocusMin(999)).toBe(PRODUCT.timer.maxFocusMin);
    expect(onboardingFocusMin(47)).toBe(45);
  });

  it('projects the level week by week from the real XP rules', () => {
    const points = projectLevels(30, [7], 8);
    expect(points).toHaveLength(9);
    expect(points[0]).toEqual({ week: 0, focusMin: 0, level: 1, progress: 0 });
    // 30 min x 6 days x 8 weeks = 1440 XP; level n needs 30·n·(n−1) XP, so level 7 (1260 XP).
    expect(points[8]).toMatchObject({ week: 8, focusMin: 1440, level: 7 });
    expect(points[8]!.progress).toBeCloseTo(180 / 420);
    expect(points.every((point, index) => index === 0 || point.level >= points[index - 1]!.level)).toBe(true);
  });
});
