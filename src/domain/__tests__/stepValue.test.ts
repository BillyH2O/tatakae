import { minuteOfDay, stepValue } from '../stepValue';

describe('stepValue', () => {
  it('moves by one step on the grid', () => {
    expect(stepValue(30, 1, 5, 5, 180)).toBe(35);
    expect(stepValue(30, -1, 5, 5, 180)).toBe(25);
  });

  it('snaps an off-grid value onto the grid', () => {
    expect(stepValue(7, 1, 5, 0, 100)).toBe(10);
    expect(stepValue(7, -1, 5, 0, 100)).toBe(5);
  });

  it('stays inside the bounds', () => {
    expect(stepValue(180, 1, 5, 5, 180)).toBe(180);
    expect(stepValue(5, -1, 5, 5, 180)).toBe(5);
    expect(stepValue(3, -1, 5, 1, 10)).toBe(1);
  });
});

describe('minuteOfDay', () => {
  it('wraps around midnight', () => {
    expect(minuteOfDay(9, 30)).toBe(570);
    expect(minuteOfDay(24, 0)).toBe(0);
    expect(minuteOfDay(0, -5)).toBe(1435);
  });
});
