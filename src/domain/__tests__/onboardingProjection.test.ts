import { FOES, projectLevels } from '../onboardingPlan';
import {
  AVERAGE_DISCIPLINE,
  AVERAGE_SCREEN_MIN,
  PROJECTION_CARDS,
  PROJECTION_WEEKS,
  afterSnapshot,
  beforeSnapshot,
  blendSnapshots,
  cardFill,
  hoursReclaimedPerYear,
  projectionVerdict,
  type ProjectionInput,
} from '../onboardingProjection';

const input = (overrides: Partial<ProjectionInput> = {}): ProjectionInput => ({
  screenMin: 240,
  paceMin: 60,
  restDays: [7],
  fights: ['learning', 'health'],
  foe: 'phone',
  ...overrides,
});

describe('onboardingProjection', () => {
  it('before: the phone time given, level 1, little focus, low scores', () => {
    const before = beforeSnapshot(input());
    expect(before.screenMinPerDay).toBe(240);
    expect(before.level).toBe(1);
    expect(before.focusMinPerWeek).toBeLessThan(60);
    expect(before.discipline).toBeLessThan(60);
  });

  it('before: less phone, more discipline', () => {
    const scores = [0, 120, 240, 480, 720].map((screenMin) => beforeSnapshot(input({ screenMin })).discipline);
    scores.slice(1).forEach((score, index) => expect(score).toBeLessThan(scores[index]!));
  });

  it('before: the foe shapes the focus and the weakest score', () => {
    const focus = new Set(FOES.map((foe) => beforeSnapshot(input({ foe })).focusMinPerWeek));
    expect(focus.size).toBeGreaterThan(1);
    const quit = beforeSnapshot(input({ foe: 'quit' }));
    expect(Math.min(...Object.values(quit.axes))).toBe(quit.axes.regularity);
    const start = beforeSnapshot(input({ foe: 'start' }));
    expect(Math.min(...Object.values(start.axes))).toBe(start.organisation);
  });

  it('after: better on every card; level and focus follow the real XP rules', () => {
    const before = beforeSnapshot(input());
    const after = afterSnapshot(input());
    expect(after.discipline).toBeGreaterThan(before.discipline);
    expect(after.regularity).toBeGreaterThan(before.regularity);
    expect(after.organisation).toBeGreaterThan(before.organisation);
    expect(after.focusMinPerWeek).toBe(360);
    expect(after.screenMinPerDay).toBe(240 - Math.round(360 / 7));
    expect(after.level).toBe(projectLevels(60, [7], PROJECTION_WEEKS)[PROJECTION_WEEKS]?.level);
  });

  it('verdict: good news above the average player, bad news at it or below', () => {
    expect(projectionVerdict(beforeSnapshot(input({ screenMin: 60 }))).kind).toBe('good');
    expect(projectionVerdict(beforeSnapshot(input({ screenMin: AVERAGE_SCREEN_MIN }))).kind).toBe('bad');
    const bad = projectionVerdict(beforeSnapshot(input({ screenMin: 480 })));
    expect(bad.kind).toBe('bad');
    expect(bad.discipline).toBeLessThan(bad.average);
    expect(bad.average).toBe(AVERAGE_DISCIPLINE);
  });

  it('after: every discipline axis grows, even for a player already ahead, and ends above the average', () => {
    for (const screenMin of [0, 240, 720]) {
      const before = beforeSnapshot(input({ screenMin }));
      const after = afterSnapshot(input({ screenMin }));
      for (const [axis, value] of Object.entries(after.axes)) {
        expect(value).toBeGreaterThan(before.axes[axis as keyof typeof before.axes]);
        expect(value).toBeLessThanOrEqual(100);
      }
      expect(after.discipline).toBeGreaterThan(AVERAGE_DISCIPLINE);
    }
  });

  it('never shows negative phone time', () => {
    expect(afterSnapshot(input({ screenMin: 0, paceMin: 120 })).screenMinPerDay).toBe(0);
  });

  it('counts the hours sealed away from the phone in a year', () => {
    expect(hoursReclaimedPerYear(60, [7])).toBe(312);
  });

  it('blends from the "before" cards to the "after" ones', () => {
    const before = beforeSnapshot(input());
    const after = afterSnapshot(input());
    expect(blendSnapshots(before, after, 0)).toEqual(before);
    expect(blendSnapshots(before, after, 1)).toEqual(after);
    const half = blendSnapshots(before, after, 0.5);
    expect(half.focusMinPerWeek).toBeGreaterThan(before.focusMinPerWeek);
    expect(half.focusMinPerWeek).toBeLessThan(after.focusMinPerWeek);
  });

  it('fills every bar between 0 and 1, fuller after except the phone', () => {
    const before = beforeSnapshot(input());
    const after = afterSnapshot(input());
    const scale = { weeklyGoalMin: after.focusMinPerWeek, maxLevel: after.level };
    for (const id of PROJECTION_CARDS) {
      const from = cardFill(id, before, scale);
      const to = cardFill(id, after, scale);
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeLessThanOrEqual(1);
      if (id === 'phone') expect(to).toBeLessThan(from);
      else expect(to).toBeGreaterThan(from);
    }
  });
});
