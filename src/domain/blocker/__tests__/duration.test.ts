import { PRODUCT } from '../../../config/product';
import {
  isOpenEnded,
  limitProgress,
  limitWindowStart,
  nextLimitReset,
  plannedEndAt,
  validateLimitMinutes,
} from '../duration';

const at = (y: number, m: number, day: number, h: number, min = 0) => new Date(y, m - 1, day, h, min).getTime();
const MIN = 60_000;

describe('blocking durations', () => {
  const now = at(2026, 10, 22, 14, 0);

  it('computes the planned end of presets, custom durations and "until end of day"', () => {
    expect(plannedEndAt({ kind: 'preset', minutes: 30 }, now)).toEqual({ ok: true, endAt: now + 30 * MIN });
    expect(plannedEndAt({ kind: 'custom', hours: 1, minutes: 30 }, now)).toEqual({ ok: true, endAt: now + 90 * MIN });
    expect(plannedEndAt({ kind: 'endOfDay' }, now)).toEqual({ ok: true, endAt: at(2026, 10, 23, 0, 0) });
  });

  it('"until opened" has no timed end, only a safety horizon, and is told apart from timed blocks', () => {
    const result = plannedEndAt({ kind: 'untilOpened' }, now);
    if (!result.ok) throw new Error('expected a plan');
    expect(result.endAt).toBe(now + PRODUCT.blocker.untilOpenedHorizonMin * MIN);
    expect(isOpenEnded({ startedAt: now, plannedEndAt: result.endAt })).toBe(true);
    expect(isOpenEnded({ startedAt: now, plannedEndAt: now + PRODUCT.blocker.maxDurationMin * MIN })).toBe(false);
  });

  it('rejects invalid, too short and too long durations', () => {
    expect(plannedEndAt({ kind: 'custom', hours: 0, minutes: 60 }, now)).toEqual({ ok: false, error: 'invalid' });
    expect(plannedEndAt({ kind: 'custom', hours: 1.5, minutes: 0 }, now)).toEqual({ ok: false, error: 'invalid' });
    expect(plannedEndAt({ kind: 'custom', hours: 0, minutes: 2 }, now)).toEqual({ ok: false, error: 'tooShort' });
    expect(plannedEndAt({ kind: 'custom', hours: 25, minutes: 0 }, now)).toEqual({ ok: false, error: 'tooLong' });
    expect(plannedEndAt({ kind: 'endOfDay' }, at(2026, 10, 22, 23, 58))).toEqual({ ok: false, error: 'tooShort' });
  });

  it('"until end of day" ends at local midnight on a DST night', () => {
    const result = plannedEndAt({ kind: 'endOfDay' }, at(2026, 10, 24, 22, 0));
    expect(result).toEqual({ ok: true, endAt: at(2026, 10, 25, 0, 0) });
  });
});

describe('daily usage limits', () => {
  it('finds the allowance window from the reset time', () => {
    expect(limitWindowStart(at(2026, 10, 22, 2, 0), 4 * 60)).toBe(at(2026, 10, 21, 4, 0));
    expect(limitWindowStart(at(2026, 10, 22, 5, 0), 4 * 60)).toBe(at(2026, 10, 22, 4, 0));
    expect(limitWindowStart(at(2026, 10, 22, 5, 0), 0)).toBe(at(2026, 10, 22, 0, 0));
    expect(nextLimitReset(at(2026, 10, 22, 5, 0), 0)).toBe(at(2026, 10, 23, 0, 0));
  });

  it('reports warning at 80 % and reached at 100 %, from measured usage only', () => {
    expect(limitProgress(10 * MIN, 30, 80)).toMatchObject({ state: 'ok', remainingSec: 20 * 60 });
    expect(limitProgress(24 * MIN, 30, 80)).toMatchObject({ state: 'warning', remainingSec: 6 * 60 });
    expect(limitProgress(30 * MIN, 30, 80)).toMatchObject({ state: 'reached', remainingSec: 0, ratio: 1 });
    expect(limitProgress(45 * MIN, 30, 80)).toMatchObject({ state: 'reached', ratio: 1 });
  });

  it('validates the allowance', () => {
    expect(validateLimitMinutes(30)).toBe(true);
    expect(validateLimitMinutes(0)).toBe(false);
    expect(validateLimitMinutes(2.5)).toBe(false);
    expect(validateLimitMinutes(24 * 60)).toBe(false);
  });
});
