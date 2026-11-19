/** @jest-environment node */
import { getActiveSession } from '../../db/repositories';
import { createFakeClock, createSequentialIds } from '../../test/fakeClock';
import { createMigratedDb } from '../../test/factories';
import { continueCycle, endCycle, getPomodoroCycle, startCycleBreak, startCycleSession } from '../pomodoroService';
import { finishSession, getActiveBreak, reconcileActiveSession } from '../sessionService';

const MIN = 60_000;
const START = new Date(2026, 9, 22, 9, 0, 0).getTime();
const PLAN = { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, rounds: 2 };
const TARGET = { categoryId: null, taskId: null, habitOccurrenceId: null };

async function setup() {
  const db = await createMigratedDb(START);
  const clock = createFakeClock(START);
  const newId = createSequentialIds('p');
  return { db, clock, newId };
}

async function runToEnd(env: Awaited<ReturnType<typeof setup>>) {
  env.clock.advance(PLAN.focusMin * MIN);
  await reconcileActiveSession(env.db, env.clock, env.newId);
}

describe('pomodoro cycle service', () => {
  it('starts a countdown of the plan focus length', async () => {
    const env = await setup();
    const result = await startCycleSession(env.db, env.clock, env.newId, PLAN, TARGET);
    if (!result.ok) throw new Error('start refused');
    expect(await getActiveSession(env.db)).toMatchObject({ mode: 'countdown', plannedSec: 1500 });
    expect(await getPomodoroCycle(env.db)).toMatchObject({ done: 0, currentSessionId: result.sessionId });
  });

  it('runs short break, next round, then long break and a new set', async () => {
    const env = await setup();
    const first = await startCycleSession(env.db, env.clock, env.newId, PLAN, TARGET);
    if (!first.ok) throw new Error('start refused');
    await runToEnd(env);
    await startCycleBreak(env.db, env.clock, first.sessionId);
    expect(await getActiveBreak(env.db)).toMatchObject({ kind: 'short', durationSec: 300 });
    expect((await getPomodoroCycle(env.db))?.done).toBe(1);

    const second = await continueCycle(env.db, env.clock, env.newId);
    if (!second.ok) throw new Error('start refused');
    expect(await getActiveBreak(env.db)).toBeNull();
    await runToEnd(env);
    await startCycleBreak(env.db, env.clock, second.sessionId);
    expect(await getActiveBreak(env.db)).toMatchObject({ kind: 'long', durationSec: 900 });
    expect((await getPomodoroCycle(env.db))?.done).toBe(2);

    await continueCycle(env.db, env.clock, env.newId);
    expect((await getPomodoroCycle(env.db))?.done).toBe(0);
  });

  it('does not count a round stopped early', async () => {
    const env = await setup();
    const first = await startCycleSession(env.db, env.clock, env.newId, PLAN, TARGET);
    if (!first.ok) throw new Error('start refused');
    env.clock.advance(10 * MIN);
    await finishSession(env.db, env.clock, env.newId, first.sessionId, { reason: 'interrupted' });
    await startCycleBreak(env.db, env.clock, first.sessionId);
    expect((await getPomodoroCycle(env.db))?.done).toBe(0);
    expect(await getActiveBreak(env.db)).toMatchObject({ kind: 'short' });
  });

  it('counts a finished round even when its break was not taken', async () => {
    const env = await setup();
    await startCycleSession(env.db, env.clock, env.newId, PLAN, TARGET);
    await runToEnd(env);
    await startCycleSession(env.db, env.clock, env.newId, PLAN, TARGET);
    expect((await getPomodoroCycle(env.db))?.done).toBe(1);
  });

  it('starts a new set when the plan changes', async () => {
    const env = await setup();
    await startCycleSession(env.db, env.clock, env.newId, PLAN, TARGET);
    await runToEnd(env);
    await startCycleSession(env.db, env.clock, env.newId, { ...PLAN, focusMin: 50 }, TARGET);
    expect((await getPomodoroCycle(env.db))?.done).toBe(0);
  });

  it('ending the cycle also ends its break', async () => {
    const env = await setup();
    const first = await startCycleSession(env.db, env.clock, env.newId, PLAN, TARGET);
    if (!first.ok) throw new Error('start refused');
    await runToEnd(env);
    await startCycleBreak(env.db, env.clock, first.sessionId);
    await endCycle(env.db, env.clock);
    expect(await getPomodoroCycle(env.db)).toBeNull();
    expect(await getActiveBreak(env.db)).toBeNull();
  });
});
