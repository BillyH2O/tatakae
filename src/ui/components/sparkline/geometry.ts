export interface Point {
  x: number;
  y: number;
}

export type SparkKind = 'empty' | 'single' | 'flat' | 'line';

export interface SparkLayout {
  kind: SparkKind;
  /** Runs of two or more consecutive measurements: drawn as curves. */
  segments: Point[][];
  /** Measurements isolated by gaps: drawn as small dots, never joined to a neighbour. */
  dots: Point[];
  /** Latest available measurement. */
  marker: Point | null;
}

const num = (value: number): string => value.toFixed(2);

/**
 * Places `values` (null = not recorded) in a `width` × `height` box. X is the position in the series, so
 * unrecorded trailing days (period in progress) leave the right side empty. Y is scaled between the
 * lowest and highest measurement; constant data sits on the middle line. Gaps break the line, unless
 * `connectGaps` is set for metrics where a null only means "nothing to measure that day" (no quest due).
 * Leading and trailing nulls always stay empty.
 */
export function layoutSparkline(
  values: readonly (number | null)[],
  width: number,
  height: number,
  padding: number,
  connectGaps = false,
): SparkLayout {
  const valid = values.filter((value): value is number => value !== null && Number.isFinite(value));
  if (valid.length === 0) return { kind: 'empty', segments: [], dots: [], marker: null };

  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const flat = max === min;
  const innerW = Math.max(0, width - padding * 2);
  const innerH = Math.max(0, height - padding * 2);
  const last = values.length - 1;

  const place = (value: number, index: number): Point => ({
    x: last === 0 ? width / 2 : padding + (index / last) * innerW,
    y: flat ? height / 2 : padding + (1 - (value - min) / (max - min)) * innerH,
  });

  const segments: Point[][] = [];
  const dots: Point[] = [];
  let run: Point[] = [];
  let marker: Point | null = null;
  const flush = () => {
    if (run.length >= 2) segments.push(run);
    else if (run.length === 1 && run[0]) dots.push(run[0]);
    run = [];
  };

  values.forEach((value, index) => {
    if (value === null || !Number.isFinite(value)) {
      if (!connectGaps) flush();
      return;
    }
    const point = place(value, index);
    run.push(point);
    marker = point;
  });
  flush();

  const kind: SparkKind = valid.length === 1 ? 'single' : flat ? 'flat' : 'line';
  return { kind, segments, dots, marker };
}

/**
 * Monotone cubic path (Fritsch–Carlson): smooth, but it never overshoots a measurement, so a
 * curve cannot suggest a peak or a dip that the data does not have.
 */
export function smoothPath(points: readonly Point[]): string {
  const first = points[0];
  if (!first) return '';
  if (points.length === 1) return `M${num(first.x)} ${num(first.y)}`;

  const n = points.length;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const a = points[i] as Point;
    const b = points[i + 1] as Point;
    const h = b.x - a.x;
    dx.push(h);
    slope.push(h === 0 ? 0 : (b.y - a.y) / h);
  }

  const tangent: number[] = new Array<number>(n).fill(0);
  tangent[0] = slope[0] ?? 0;
  tangent[n - 1] = slope[n - 2] ?? 0;
  for (let i = 1; i < n - 1; i += 1) {
    const left = slope[i - 1] ?? 0;
    const right = slope[i] ?? 0;
    tangent[i] = left * right <= 0 ? 0 : (left + right) / 2;
  }
  for (let i = 0; i < n - 1; i += 1) {
    const m = slope[i] ?? 0;
    if (m === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = (tangent[i] ?? 0) / m;
    const b = (tangent[i + 1] ?? 0) / m;
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      tangent[i] = tau * a * m;
      tangent[i + 1] = tau * b * m;
    }
  }

  let d = `M${num(first.x)} ${num(first.y)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const a = points[i] as Point;
    const b = points[i + 1] as Point;
    const h = (dx[i] ?? 0) / 3;
    d += ` C${num(a.x + h)} ${num(a.y + (tangent[i] ?? 0) * h)} ${num(b.x - h)} ${num(b.y - (tangent[i + 1] ?? 0) * h)} ${num(b.x)} ${num(b.y)}`;
  }
  return d;
}

/** The area between a smooth curve and the baseline, for the soft gradient under the line. */
export function areaPath(points: readonly Point[], baseY: number): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length < 2) return '';
  return `${smoothPath(points)} L${num(last.x)} ${num(baseY)} L${num(first.x)} ${num(baseY)} Z`;
}
