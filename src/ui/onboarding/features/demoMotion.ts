import { useEffect, useState } from 'react';

import { nextDemoChecks } from '../../../domain/onboardingDemo';

/** Re-render rate of the demos: smooth enough for a bar or an arc, light on the JS thread. */
export const DEMO_TICK_MS = 50;

/**
 * Milliseconds played by an onboarding demo. Loops over `cycleMs`, or stops at `cycleMs` when
 * `loop` is false. Frozen while not `running`; with reduced motion it sits on the last frame.
 * A plain interval: a looped `Animated` timing stalls on web.
 */
export function useDemoClock(
  cycleMs: number,
  options: { running?: boolean; loop?: boolean; reducedMotion: boolean },
): number {
  return useDemoLoop(cycleMs, options).elapsed;
}

/** `useDemoClock` plus the number of loops played so far, so a tap can last until the next loop. */
export function useDemoLoop(
  cycleMs: number,
  { running = true, loop = true, reducedMotion }: { running?: boolean; loop?: boolean; reducedMotion: boolean },
): { elapsed: number; round: number } {
  const [clock, setClock] = useState({ elapsed: 0, round: 0 });
  const finished = !loop && clock.elapsed >= cycleMs;

  useEffect(() => {
    if (reducedMotion || !running || finished) return undefined;
    const id = setInterval(
      () =>
        setClock(({ elapsed, round }) => {
          const next = elapsed + DEMO_TICK_MS;
          if (!loop) return { elapsed: Math.min(cycleMs, next), round };
          return next >= cycleMs ? { elapsed: next % cycleMs, round: round + 1 } : { elapsed: next, round };
        }),
      DEMO_TICK_MS,
    );
    return () => clearInterval(id);
  }, [cycleMs, loop, running, finished, reducedMotion]);

  return reducedMotion ? { elapsed: cycleMs, round: 0 } : clock;
}

/**
 * A list that checks itself one item per beat, then opens again. A tap toggles one item; every
 * change restarts the beat, so a tap is never overridden at once. Reduced motion: all checked.
 */
export function useAutoChecks(
  count: number,
  { leadMs, stepMs, holdMs, reducedMotion }: { leadMs: number; stepMs: number; holdMs: number; reducedMotion: boolean },
): readonly [readonly boolean[], (index: number) => void, number] {
  const [done, setDone] = useState<readonly boolean[]>(() => Array.from({ length: count }, () => reducedMotion));
  /** Full lists opened again so far. */
  const [rounds, setRounds] = useState(0);

  useEffect(() => {
    if (reducedMotion || count === 0) return undefined;
    const full = done.every(Boolean);
    const delay = full ? holdMs : done.some(Boolean) ? stepMs : leadMs;
    const id = setTimeout(() => {
      if (full) setRounds((value) => value + 1);
      setDone((list) => nextDemoChecks(list));
    }, delay);
    return () => clearTimeout(id);
  }, [done, count, leadMs, stepMs, holdMs, reducedMotion]);

  const toggle = (index: number) => setDone((list) => list.map((value, at) => (at === index ? !value : value)));
  return [done, toggle, rounds] as const;
}
