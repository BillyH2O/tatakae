import type { Interval } from '../types';

/**
 * XP for a manual blocking session completed normally (HYPOTHÈSE PRODUIT, `PRODUCT.blocker`).
 * Minutes that overlap a recorded focus session are excluded: those already earn focus XP, so the
 * same minute is never rewarded twice. Ended-early or unconfirmed sessions earn nothing.
 */
export function blockerSessionXp(blocked: Interval, focus: readonly Interval[], xpPerMinute: number): number {
  if (xpPerMinute <= 0 || blocked.end <= blocked.start) return 0;
  // Union of the focus intervals clipped to the blocked window.
  const clipped = focus
    .map((interval) => ({ start: Math.max(interval.start, blocked.start), end: Math.min(interval.end, blocked.end) }))
    .filter((interval) => interval.end > interval.start)
    .sort((a, b) => a.start - b.start);
  let overlapMs = 0;
  let cursor = blocked.start;
  for (const interval of clipped) {
    const start = Math.max(interval.start, cursor);
    if (interval.end > start) {
      overlapMs += interval.end - start;
      cursor = interval.end;
    }
  }
  const freeMinutes = Math.floor((blocked.end - blocked.start - overlapMs) / 60_000);
  return Math.floor(freeMinutes * xpPerMinute);
}
