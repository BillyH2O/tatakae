import {
  beginFocus,
  breakMinutes,
  countFocus,
  currentRound,
  cycleTotals,
  newCycle,
  nextBreakKind,
  samePlan,
  type PomodoroCycle,
} from '../pomodoroCycle';

const PLAN = { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, rounds: 3 };
const TARGET = { categoryId: null, taskId: null, habitOccurrenceId: null };

function runRound(cycle: PomodoroCycle, sessionId: string, completed = true): PomodoroCycle {
  return countFocus(beginFocus(cycle, sessionId), sessionId, completed);
}

describe('pomodoro cycle', () => {
  it('starts at round 1 with nothing done', () => {
    const cycle = newCycle(PLAN, TARGET);
    expect(cycle.done).toBe(0);
    expect(currentRound(cycle)).toBe(1);
    expect(nextBreakKind(cycle)).toBe('short');
  });

  it('counts completed rounds and gives the long break after the last one', () => {
    let cycle = newCycle(PLAN, TARGET);
    cycle = runRound(cycle, 's1');
    expect(cycle.done).toBe(1);
    expect(nextBreakKind(cycle)).toBe('short');
    expect(currentRound(cycle)).toBe(2);
    cycle = runRound(cycle, 's2');
    cycle = runRound(cycle, 's3');
    expect(cycle.done).toBe(3);
    expect(nextBreakKind(cycle)).toBe('long');
    expect(breakMinutes(PLAN, nextBreakKind(cycle))).toBe(15);
  });

  it('starts a new set after the long break', () => {
    let cycle = newCycle(PLAN, TARGET);
    for (const id of ['s1', 's2', 's3']) cycle = runRound(cycle, id);
    expect(currentRound(cycle)).toBe(1);
    cycle = beginFocus(cycle, 's4');
    expect(cycle.done).toBe(0);
    expect(cycle.currentSessionId).toBe('s4');
  });

  it('does not count a session stopped early', () => {
    const cycle = runRound(newCycle(PLAN, TARGET), 's1', false);
    expect(cycle.done).toBe(0);
    expect(nextBreakKind(cycle)).toBe('short');
  });

  it('counts a session once', () => {
    const once = runRound(newCycle(PLAN, TARGET), 's1');
    expect(countFocus(once, 's1', true).done).toBe(1);
  });

  it('ignores sessions that are not the cycle one', () => {
    const cycle = beginFocus(newCycle(PLAN, TARGET), 's1');
    expect(countFocus(cycle, 'other', true)).toBe(cycle);
  });

  it('compares plans field by field', () => {
    expect(samePlan(PLAN, { ...PLAN })).toBe(true);
    expect(samePlan(PLAN, { ...PLAN, rounds: 4 })).toBe(false);
  });

  it('totals a cycle: focus, breaks in between, then the long break', () => {
    expect(cycleTotals(PLAN)).toEqual({ focusMin: 75, shortBreaks: 2, totalMin: 75 + 10 + 15 });
  });
});
