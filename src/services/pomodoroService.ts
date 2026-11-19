import { APP_STATE_KEYS } from '../config/appStateKeys';
import { getSession } from '../db/repositories';
import { appStateRepo } from '../db/repositories/keyValue';
import type { SqlDb } from '../db/SqlDb';
import {
  beginFocus,
  breakMinutes,
  countFocus,
  type CycleTarget,
  newCycle,
  nextBreakKind,
  type PomodoroCycle,
  type PomodoroPlan,
  samePlan,
} from '../domain/timer/pomodoroCycle';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';
import type { IdGenerator } from './ids';
import { endBreak, getActiveBreak, startBreak, startSession, type StartSessionResult } from './sessionService';

const SEC_PER_MIN = 60;

/** Pomodoro cycle in progress, or null. Stored in `app_state`; nothing here is focus or XP. */
export async function getPomodoroCycle(db: SqlDb): Promise<PomodoroCycle | null> {
  return appStateRepo.get<PomodoroCycle>(db, APP_STATE_KEYS.pomodoroCycle);
}

async function saveCycle(db: SqlDb, clock: Clock, cycle: PomodoroCycle): Promise<void> {
  await appStateRepo.set(db, APP_STATE_KEYS.pomodoroCycle, cycle, clock.now());
  dataEvents.emit('sessions');
}

/** Counts the cycle's last session once it has ended (summary closed, break skipped…). */
async function settled(db: SqlDb, cycle: PomodoroCycle): Promise<PomodoroCycle> {
  const sessionId = cycle.currentSessionId;
  if (!sessionId || cycle.lastCountedSessionId === sessionId) return cycle;
  const session = await getSession(db, sessionId);
  if (!session || session.status === 'running' || session.status === 'paused') return cycle;
  return countFocus(cycle, sessionId, session.status === 'completed');
}

async function startRound(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  cycle: PomodoroCycle,
): Promise<StartSessionResult> {
  const result = await startSession(db, clock, newId, {
    mode: 'countdown',
    plannedSec: cycle.plan.focusMin * SEC_PER_MIN,
    categoryId: cycle.categoryId,
    taskId: cycle.taskId,
    habitOccurrenceId: cycle.habitOccurrenceId,
  });
  if (result.ok) await saveCycle(db, clock, beginFocus(await settled(db, cycle), result.sessionId));
  return result;
}

/**
 * Starts a focus round from the setup screen. The same plan and target carry on the set in
 * progress; anything else starts a new set.
 */
export async function startCycleSession(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  plan: PomodoroPlan,
  target: CycleTarget,
): Promise<StartSessionResult> {
  const existing = await getPomodoroCycle(db);
  const carryOn =
    existing !== null &&
    samePlan(existing.plan, plan) &&
    existing.categoryId === target.categoryId &&
    existing.taskId === target.taskId &&
    existing.habitOccurrenceId === target.habitOccurrenceId;
  return startRound(db, clock, newId, carryOn ? existing : newCycle(plan, target));
}

/** Starts the next round, from a break (skipped or over) or after the summary. */
export async function continueCycle(db: SqlDb, clock: Clock, newId: IdGenerator): Promise<StartSessionResult> {
  const cycle = await getPomodoroCycle(db);
  if (!cycle) throw new Error('No pomodoro cycle in progress');
  return startRound(db, clock, newId, cycle);
}

/** After a cycle session: counts it (only when it ran to its end), then the short or long break. */
export async function startCycleBreak(db: SqlDb, clock: Clock, sessionId: string): Promise<void> {
  const cycle = await getPomodoroCycle(db);
  if (!cycle || cycle.currentSessionId !== sessionId) throw new Error('Not a session of the pomodoro cycle');
  const counted = await settled(db, cycle);
  const kind = nextBreakKind(counted);
  await saveCycle(db, clock, counted);
  await startBreak(db, clock, breakMinutes(counted.plan, kind) * SEC_PER_MIN, kind);
}

/** Leaves the cycle; a cycle break in progress ends with it. */
export async function endCycle(db: SqlDb, clock: Clock): Promise<void> {
  await appStateRepo.remove(db, APP_STATE_KEYS.pomodoroCycle);
  const activeBreak = await getActiveBreak(db);
  if (activeBreak?.kind) await endBreak(db, clock);
  else dataEvents.emit('sessions');
}
