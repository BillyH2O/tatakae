import { useEffect, useRef, useState } from 'react';

import { type Clock, systemClock } from '../services/clock';
import { subscribeNow } from './nowTicker';
import { useScreenActive } from './useScreenActive';

/**
 * Current instant, refreshed every `intervalMs` while `enabled` and the screen is shown, and when
 * the app returns to the foreground. Used only for rendering: all timer values are derived from
 * stored timestamps, so a frozen timer in the background never changes the result.
 *
 * Ticks fall on `anchorMs + k × intervalMs`: pass the instant a displayed value flips on (a
 * countdown deadline) so it changes on time. Callers with the same interval and phase share one
 * timer and re-render together.
 */
export function useNow(
  intervalMs = 1000,
  enabled = true,
  anchorMs = 0,
  clock: Clock = systemClock,
): number {
  const active = useScreenActive();
  const live = enabled && active;
  const [now, setNow] = useState(() => clock.now());
  const shownAt = useRef(now);

  useEffect(() => {
    if (!live) return undefined;
    return subscribeNow(clock, intervalMs, anchorMs, shownAt.current, (next) => {
      shownAt.current = next;
      setNow(next);
    });
  }, [anchorMs, clock, intervalMs, live]);

  return now;
}
