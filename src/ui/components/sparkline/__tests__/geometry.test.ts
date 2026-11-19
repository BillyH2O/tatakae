import { areaPath, layoutSparkline, smoothPath } from '../geometry';

const W = 112;
const H = 50;
const PAD = 7;

describe('layoutSparkline', () => {
  it('no measurement: empty', () => {
    expect(layoutSparkline([], W, H, PAD).kind).toBe('empty');
    expect(layoutSparkline([null, null], W, H, PAD)).toEqual({ kind: 'empty', segments: [], dots: [], marker: null });
  });

  it('a single measurement is a dot, never an invented curve', () => {
    const layout = layoutSparkline([null, 42, null], W, H, PAD);
    expect(layout.kind).toBe('single');
    expect(layout.segments).toHaveLength(0);
    expect(layout.dots).toHaveLength(1);
    expect(layout.marker).toEqual(layout.dots[0]);
  });

  it('constant values draw a horizontal line across the box', () => {
    const layout = layoutSparkline([5, 5, 5, 5], W, H, PAD);
    expect(layout.kind).toBe('flat');
    const [segment] = layout.segments;
    expect(segment).toHaveLength(4);
    expect(new Set(segment?.map((p) => p.y))).toEqual(new Set([H / 2]));
    expect(segment?.[0]?.x).toBe(PAD);
    expect(segment?.at(-1)?.x).toBe(W - PAD);
  });

  it('zero is a value like another one (all-zero history is a flat line)', () => {
    expect(layoutSparkline([0, 0, 0], W, H, PAD).kind).toBe('flat');
  });

  it('scales to the data: highest value on top, lowest at the bottom, latest point is the marker', () => {
    const layout = layoutSparkline([1, 3, 2], W, H, PAD);
    const [segment] = layout.segments;
    expect(segment?.[1]?.y).toBe(PAD);
    expect(segment?.[0]?.y).toBe(H - PAD);
    expect(layout.marker).toEqual(segment?.[2]);
  });

  it('gaps break the line instead of joining distant values', () => {
    const layout = layoutSparkline([1, 2, null, 4, 3, null, 7], W, H, PAD);
    expect(layout.segments).toHaveLength(2);
    expect(layout.segments.map((s) => s.length)).toEqual([2, 2]);
    expect(layout.dots).toHaveLength(1);
    expect(layout.marker?.x).toBe(W - PAD);
  });

  it('connectGaps joins across days with nothing to measure but keeps the empty tail', () => {
    const layout = layoutSparkline([1, null, 3, null, 2, null, null], W, H, PAD, true);
    expect(layout.segments).toHaveLength(1);
    expect(layout.segments[0]).toHaveLength(3);
    expect(layout.dots).toHaveLength(0);
    expect(layout.marker?.x).toBeCloseTo(PAD + (4 / 6) * (W - PAD * 2));
  });

  it('unrecorded trailing days keep their space on the right', () => {
    const layout = layoutSparkline([1, 2, 3, null, null, null, null], W, H, PAD);
    expect(layout.marker?.x).toBeCloseTo(PAD + (2 / 6) * (W - PAD * 2));
  });
});

describe('smoothPath', () => {
  const yOf = (command: string): number[] => command.split(/[ C]/).filter(Boolean).map(Number);

  it('is empty without points and a bare move for one point', () => {
    expect(smoothPath([])).toBe('');
    expect(smoothPath([{ x: 3, y: 4 }])).toBe('M3.00 4.00');
  });

  it('never overshoots the data: control points stay between neighbouring values', () => {
    const points = [
      { x: 0, y: 40 },
      { x: 20, y: 10 },
      { x: 40, y: 10 },
      { x: 60, y: 40 },
    ];
    const path = smoothPath(points);
    const numbers = yOf(path.replace(/^M/, ''));
    // Every y coordinate (odd positions) lies inside [10, 40].
    const ys = numbers.filter((_, index) => index % 2 === 1);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...ys)).toBeLessThanOrEqual(40);
  });

  it('a flat run stays perfectly flat', () => {
    const ys = yOf(
      smoothPath([
        { x: 0, y: 25 },
        { x: 10, y: 25 },
        { x: 20, y: 25 },
      ]).replace(/^M/, ''),
    ).filter((_, index) => index % 2 === 1);
    expect(new Set(ys)).toEqual(new Set([25]));
  });

  it('areaPath closes down to the baseline', () => {
    const path = areaPath(
      [
        { x: 0, y: 10 },
        { x: 10, y: 20 },
      ],
      48,
    );
    expect(path.endsWith('L10.00 48.00 L0.00 48.00 Z')).toBe(true);
    expect(areaPath([{ x: 0, y: 0 }], 48)).toBe('');
  });
});
