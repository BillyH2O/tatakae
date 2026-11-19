import { disciplineRadarShape } from '../../ui/components/DisciplineRadar';
import { computeDiscipline, meanScore, ratioScore, weakestAxis, withTodayDone, type DisciplineWindow } from '../discipline';
import type { RadarAxisResult } from '../radar';

const axis = (id: RadarAxisResult['axis'], value: number | null): RadarAxisResult =>
  ({ axis: id, value, status: value === null ? 'insufficient' : 'ok', inProgress: false, detail: { axis: id } }) as RadarAxisResult;

const window = (focus: number | null, habits: [number, number], missions: [number, number]): DisciplineWindow => ({
  radar: [axis('strength', 90), axis('endurance', focus), axis('mental', 50), axis('consistency', 25)],
  habits: { done: habits[0], planned: habits[1] },
  missions: { done: missions[0], planned: missions[1] },
});

describe('discipline', () => {
  it('scores a ratio out of 100 and has no value without anything planned', () => {
    expect(ratioScore({ done: 3, planned: 4 })).toBe(75);
    expect(ratioScore({ done: 0, planned: 0 })).toBeNull();
    expect(ratioScore({ done: 5, planned: 4 })).toBe(100);
  });

  it('counts only what is already done today', () => {
    expect(withTodayDone({ done: 4, planned: 6 }, { done: 1, planned: 3 })).toEqual({ done: 5, planned: 7 });
  });

  it('averages the axes that have data, ignoring the rest', () => {
    expect(meanScore([80, null, 40])).toBe(60);
    expect(meanScore([null, null])).toBeNull();
  });

  it('maps the focus radar axes and leaves focus quality out', () => {
    const result = computeDiscipline(window(60, [3, 4], [0, 0]), window(null, [1, 4], [1, 2]));
    expect(result.axes.map((a) => [a.axis, a.value])).toEqual([
      ['focus', 60],
      ['habits', 75],
      ['missions', null],
      ['regularity', 25],
      ['followThrough', 50],
    ]);
    // (60 + 75 + 25 + 50) / 4, missions has no data.
    expect(result.score).toBe(52.5);
    // Previous window: habits 25, missions 50, regularity 25, follow-through 50.
    expect(result.previousScore).toBe(37.5);
    expect(result.axes.find((a) => a.axis === 'missions')?.previous).toBe(50);
  });
});

describe('disciplineRadarShape', () => {
  it('skips axes without data and needs three vertices for a polygon', () => {
    const shape = disciplineRadarShape([
      { value: 100, previous: null },
      { value: null, previous: 50 },
      { value: 50, previous: null },
      { value: 20, previous: null },
      { value: null, previous: null },
    ]);
    expect(shape.current.map((v) => v.index)).toEqual([0, 2, 3]);
    expect(shape.currentPolygon).not.toBeNull();
    expect(shape.previousPolygon).toBeNull();
    // Full score on the top axis reaches the outer ring straight up.
    expect(shape.current[0]!.x).toBeCloseTo(120);
  });
});

describe('weakestAxis', () => {
  it('picks the lowest measured axis under the threshold', () => {
    const result = computeDiscipline(window(60, [3, 4], [0, 4]), null);
    expect(weakestAxis(result, 60)?.axis).toBe('missions');
  });

  it('ignores axes without data', () => {
    const result = computeDiscipline(window(null, [0, 0], [0, 0]), null);
    // Measured: regularity 25, follow-through 50.
    expect(weakestAxis(result, 60)?.axis).toBe('regularity');
  });

  it('flags nothing when every measured axis is at or above the threshold', () => {
    const result = computeDiscipline(window(80, [4, 4], [3, 3]), null);
    expect(weakestAxis(result, 20)).toBeNull();
  });
});
