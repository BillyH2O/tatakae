/**
 * Pomodoro cycle: focus rounds separated by short breaks, a long break after the last round.
 * Pure bookkeeping only. Every transition is still started by the user (PRODUCT_SPEC §9).
 */

export interface PomodoroPlan {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  /** Focus rounds before the long break. */
  rounds: number;
}

export interface CycleTarget {
  categoryId: string | null;
  taskId: string | null;
  habitOccurrenceId: string | null;
}

export interface PomodoroCycle extends CycleTarget {
  plan: PomodoroPlan;
  /** Focus rounds completed in the current set (0..rounds). */
  done: number;
  /** Focus session started for this cycle; other sessions never touch it. */
  currentSessionId: string | null;
  /** Last session already counted, so counting it again is a no-op. */
  lastCountedSessionId: string | null;
}

export type BreakKind = 'short' | 'long';

export function newCycle(plan: PomodoroPlan, target: CycleTarget): PomodoroCycle {
  return { ...target, plan, done: 0, currentSessionId: null, lastCountedSessionId: null };
}

export function samePlan(a: PomodoroPlan, b: PomodoroPlan): boolean {
  return (
    a.focusMin === b.focusMin &&
    a.shortBreakMin === b.shortBreakMin &&
    a.longBreakMin === b.longBreakMin &&
    a.rounds === b.rounds
  );
}

/** True once every round of the set is done: the next break is the long one. */
export function setComplete(cycle: PomodoroCycle): boolean {
  return cycle.done >= cycle.plan.rounds;
}

/**
 * A cycle focus session has ended. Only a session that ran to its end counts as a pomodoro;
 * a session stopped early, or one that is not this cycle's, leaves the count unchanged.
 */
export function countFocus(cycle: PomodoroCycle, sessionId: string, completed: boolean): PomodoroCycle {
  if (cycle.currentSessionId !== sessionId || cycle.lastCountedSessionId === sessionId) return cycle;
  if (!completed) return { ...cycle, lastCountedSessionId: sessionId };
  return { ...cycle, done: Math.min(cycle.plan.rounds, cycle.done + 1), lastCountedSessionId: sessionId };
}

export function nextBreakKind(cycle: PomodoroCycle): BreakKind {
  return setComplete(cycle) ? 'long' : 'short';
}

export function breakMinutes(plan: PomodoroPlan, kind: BreakKind): number {
  return kind === 'long' ? plan.longBreakMin : plan.shortBreakMin;
}

/** The next focus round starts: after a full set (long break) the count starts over. */
export function beginFocus(cycle: PomodoroCycle, sessionId: string): PomodoroCycle {
  const done = setComplete(cycle) ? 0 : cycle.done;
  return { ...cycle, done, currentSessionId: sessionId };
}

/** 1-based number of the round in progress, or up next. */
export function currentRound(cycle: PomodoroCycle): number {
  return setComplete(cycle) ? 1 : cycle.done + 1;
}

export interface CycleTotals {
  focusMin: number;
  /** Short breaks sit between focus sessions; the last one is replaced by the long break. */
  shortBreaks: number;
  totalMin: number;
}

export function cycleTotals(plan: PomodoroPlan): CycleTotals {
  const focusMin = plan.focusMin * plan.rounds;
  const shortBreaks = Math.max(0, plan.rounds - 1);
  return { focusMin, shortBreaks, totalMin: focusMin + shortBreaks * plan.shortBreakMin + plan.longBreakMin };
}
