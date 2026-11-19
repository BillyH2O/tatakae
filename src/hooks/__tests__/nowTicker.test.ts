import type { Clock } from '../../services/clock';
import { msUntilNextTick, subscribeNow, TICK_MARGIN_MS, tickIndex } from '../nowTicker';

const SEC = 1000;
const T0 = new Date(2026, 10, 6, 9, 0, 0).getTime();

/** A distinct clock per test (tickers are shared per clock), reading jest's fake time. */
const newClock = (): Clock => ({ now: () => Date.now() });

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('tick math', () => {
  it('lands each tick just after anchor + k × interval', () => {
    const anchor = T0 + 300;
    expect(msUntilNextTick(T0, SEC, anchor)).toBe(300 + TICK_MARGIN_MS);
    expect(msUntilNextTick(anchor + TICK_MARGIN_MS, SEC, anchor)).toBe(SEC);
    expect(tickIndex(anchor + TICK_MARGIN_MS - 1, SEC, anchor)).toBe(tickIndex(anchor + TICK_MARGIN_MS, SEC, anchor) - 1);
  });
});

describe('subscribeNow', () => {
  it('shares one timer between subscribers of the same interval and phase', () => {
    const clock = newClock();
    const a = jest.fn();
    const b = jest.fn();
    subscribeNow(clock, SEC, 0, T0, a);
    subscribeNow(clock, SEC, 0, T0, b);
    expect(jest.getTimerCount()).toBe(1);

    // T0 is a whole second: the first tick is due right after it.
    jest.advanceTimersByTime(TICK_MARGIN_MS);
    expect(a).toHaveBeenCalledTimes(1);
    // Same instant for both: they render in the same pass.
    expect(b).toHaveBeenCalledWith(a.mock.calls[0][0]);
  });

  it('ticks right after the anchored instant, once per interval', () => {
    const clock = newClock();
    const deadline = T0 + 2_450;
    const seen: number[] = [];
    subscribeNow(clock, SEC, deadline, T0, (now) => seen.push(now));

    jest.advanceTimersByTime(3 * SEC);
    expect(seen).toEqual([T0 + 450 + TICK_MARGIN_MS, T0 + 1_450 + TICK_MARGIN_MS, T0 + 2_450 + TICK_MARGIN_MS]);
    expect(seen.some((now) => now >= deadline && now - deadline <= TICK_MARGIN_MS)).toBe(true);
  });

  it('catches up at once when a tick was missed while the subscriber was paused', () => {
    const clock = newClock();
    const listener = jest.fn();
    subscribeNow(clock, SEC, 0, T0 - 5 * SEC, listener);
    expect(listener).toHaveBeenCalledWith(T0);

    const fresh = jest.fn();
    subscribeNow(clock, SEC, 0, T0, fresh);
    expect(fresh).not.toHaveBeenCalled();
  });

  it('stops its timer when the last subscriber leaves', () => {
    const clock = newClock();
    const stopA = subscribeNow(clock, SEC, 0, T0, () => undefined);
    const stopB = subscribeNow(clock, SEC, 0, T0, () => undefined);
    stopA();
    expect(jest.getTimerCount()).toBe(1);
    stopB();
    expect(jest.getTimerCount()).toBe(0);
  });
});
