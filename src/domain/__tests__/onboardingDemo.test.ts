import { PRODUCT } from '../../config/product';
import { characterRadarShape } from '../../ui/components/CharacterRadar';
import {
  focusDemoAt,
  nextDemoChecks,
  radarDemoStats,
  skillDemoStepCount,
  skillDemoSteps,
  WINTER_ARC_DAYS,
  WINTER_ARC_TODAY,
  winterArcDemo,
  winterArcStats,
  winterArcStepCount,
} from '../onboardingDemo';

const timing = { sessionMin: 25, runMs: 7000, holdMs: 1800 };

describe('nextDemoChecks', () => {
  it('checks the first open quest, then opens them all once every one is checked', () => {
    expect(nextDemoChecks([false, false, false])).toEqual([true, false, false]);
    expect(nextDemoChecks([true, false, true])).toEqual([true, true, true]);
    expect(nextDemoChecks([true, true, true])).toEqual([false, false, false]);
  });
});

describe('focusDemoAt', () => {
  it('starts full, runs out at runMs and holds there', () => {
    expect(focusDemoAt(0, timing)).toEqual({ progress: 0, secondsLeft: 25 * 60, done: false });
    expect(focusDemoAt(3500, timing).secondsLeft).toBe(750);
    expect(focusDemoAt(7000, timing)).toEqual({ progress: 1, secondsLeft: 0, done: true });
    expect(focusDemoAt(8000, timing).done).toBe(true);
  });

  it('counts down without going back inside a run, then loops', () => {
    let last = Infinity;
    for (let ms = 0; ms < 7000; ms += 250) {
      const { secondsLeft } = focusDemoAt(ms, timing);
      expect(secondsLeft).toBeLessThanOrEqual(last);
      last = secondsLeft;
    }
    expect(focusDemoAt(8800, timing)).toEqual(focusDemoAt(0, timing));
  });
});

describe('radarDemoStats', () => {
  it('has one stat per fixed category, growing from the dashed outline', () => {
    const start = radarDemoStats(0);
    const end = radarDemoStats(1);
    expect(start).toHaveLength(PRODUCT.categories.fixed.length);
    start.forEach((stat, index) => {
      expect(stat.level).toBe(stat.previousLevel);
      expect(end[index]!.level).toBeGreaterThanOrEqual(stat.level);
      expect(Number.isInteger(end[index]!.level)).toBe(true);
    });
    expect(end.some((stat) => stat.level > stat.previousLevel)).toBe(true);
  });

  it('never shrinks as t grows and clamps outside 0..1', () => {
    const mid = radarDemoStats(0.5);
    mid.forEach((stat, index) => {
      expect(stat.level).toBeGreaterThanOrEqual(radarDemoStats(0.25)[index]!.level);
    });
    expect(radarDemoStats(2)).toEqual(radarDemoStats(1));
    expect(radarDemoStats(-1)).toEqual(radarDemoStats(0));
  });

  it('draws a valid radar at every step', () => {
    for (const t of [0, 0.3, 1]) {
      const shape = characterRadarShape(radarDemoStats(t));
      expect(shape.current).toHaveLength(PRODUCT.categories.fixed.length);
      for (const point of shape.current) {
        expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
      }
    }
  });
});

describe('skillDemoSteps', () => {
  it('turns the template into ordered roadmap steps with the given checks', () => {
    const count = skillDemoStepCount();
    expect(count).toBeGreaterThanOrEqual(3);
    const steps = skillDemoSteps([true, true]);
    expect(steps).toHaveLength(count);
    expect(steps.map((step) => step.done)).toEqual(Array.from({ length: count }, (_, index) => index < 2));
    expect(steps.every((step, index) => step.sortOrder === index && step.title.length > 0)).toBe(true);
  });
});

const QUESTS = 3;
const LAST = winterArcStepCount(QUESTS) - 1;
const TODAY = WINTER_ARC_TODAY - 1;

describe('winterArcDemo', () => {
  it('walks the days up to today, then checks the quests of the day one by one', () => {
    const start = winterArcDemo(0, QUESTS);
    expect(start.dayNumber).toBe(1);
    expect(start.states).toHaveLength(WINTER_ARC_DAYS);
    expect(start.states[0]).toBe('today');
    expect(start.states[1]).toBe('future');
    expect(start.todayDone).toEqual([false, false, false]);

    const today = winterArcDemo(TODAY, QUESTS);
    expect(today.dayNumber).toBe(WINTER_ARC_TODAY);
    expect(today.states[TODAY]).toBe('today');
    expect(today.states).toContain('missed');
    expect(today.states).toContain('partial');
    expect(today.todayDone).toEqual([false, false, false]);

    expect(winterArcDemo(TODAY + 1, QUESTS).todayDone).toEqual([true, false, false]);
    expect(winterArcDemo(TODAY + 2, QUESTS).states[TODAY]).toBe('today');

    const won = winterArcDemo(LAST, QUESTS);
    expect(won.todayDone).toEqual([true, true, true]);
    expect(won.states[TODAY]).toBe('complete');
    expect(winterArcDemo(LAST + 10, QUESTS)).toEqual(won);
  });

  it('lets a tap override one quest, which keeps today open or closes it early', () => {
    const undone = winterArcDemo(LAST, QUESTS, [null, false]);
    expect(undone.todayDone).toEqual([true, false, true]);
    expect(undone.states[TODAY]).toBe('today');

    const early = winterArcDemo(TODAY, QUESTS, [true, true, true]);
    expect(early.states[TODAY]).toBe('complete');
  });
});

describe('winterArcStats', () => {
  it('counts the streak up to yesterday while today is open, then one more once today is won', () => {
    const open = winterArcStats(winterArcDemo(TODAY, QUESTS).states);
    const won = winterArcStats(winterArcDemo(LAST, QUESTS).states);
    expect(won.streak).toBe(open.streak + 1);
    expect(won).toEqual({ streak: 8, ratePercent: 86 });
  });

  it('is empty on the first day and stops the streak at a day not fully won', () => {
    expect(winterArcStats(winterArcDemo(0, QUESTS).states)).toEqual({ streak: 0, ratePercent: 0 });
    expect(winterArcStats(['complete', 'partial', 'complete', 'complete', 'future'])).toEqual({ streak: 2, ratePercent: 75 });
  });
});
