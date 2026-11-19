import { PRODUCT } from '../config/product';
import { type ActiveBreak, APP_STATE_KEYS } from '../config/appStateKeys';
import {
  closeOpenPause,
  setOccurrenceProgress,
  setTaskProgress,
  finalizeActiveSession,
  getActiveSession,
  getHabit,
  getOccurrence,
  getRating,
  getSession,
  getTask,
  applySessionCorrection,
  countOverlappingSessions,
  deleteDaySegments,
  insertActiveSession,
  insertCorrectionAudit,
  insertDaySegments,
  insertManualSession,
  nextCorrectionRevision,
  insertPause,
  insertXpOnce,
  listPauses,
  listXpTransactions,
  markPaused,
  markRunning,
  touchLastSeen,
  upsertRating,
  xpForSession,
} from '../db/repositories';
import { isUniqueConstraintError } from '../db/errors';
import { appStateRepo } from '../db/repositories/keyValue';
import type { SqlDb } from '../db/SqlDb';
import { type EditError, type ManualEntryInput, planCorrection, planManualEntry, xpDelta } from '../domain/sessionEdit';
import { deadline, endedAtForFocusedSec, reconcile, resolveFinish } from '../domain/timer/machine';
import type { BreakKind } from '../domain/timer/pomodoroCycle';
import { splitIntervalsByLocalDay } from '../domain/time/splitByDay';
import { toLocalDate } from '../domain/time/localDate';
import { contributeTracking } from '../domain/tracking';
import type { Session, SessionMode, StopReason } from '../domain/types';
import { xpForFocusedSec } from '../domain/xp';
import { recordPomodoroRelease, shouldBlockFocusSession, syncBlocker } from './blockerService';
import type { Clock } from './clock';
import { toMinutes, track } from './analytics';
import { dataEvents } from './dataEvents';
import type { IdGenerator } from './ids';
import { syncTimerNotifications } from './notificationService';
import { clearPriorityMissionIfInvalid } from './questService';

/** App Blocker follows the timer; a blocker failure never breaks a session transition. */
async function syncBlockerQuietly(db: SqlDb, clock: Clock): Promise<void> {
  try {
    await syncBlocker(db, clock);
  } catch (error) {
    console.warn('App Blocker sync failed', error);
  }
}

export interface StartSessionInput {
  mode: SessionMode;
  /** Required (and > 0) for a countdown; ignored for a stopwatch. */
  plannedSec: number | null;
  categoryId: string | null;
  taskId: string | null;
  habitOccurrenceId: string | null;
}

export type StartSessionResult =
  | { ok: true; sessionId: string }
  | { ok: false; reason: 'already_active'; activeSessionId: string };

/** Starts a session; refuses (without side effects) when another one is running or paused. */
export async function startSession(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  input: StartSessionInput,
): Promise<StartSessionResult> {
  if (input.mode === 'countdown' && (input.plannedSec === null || input.plannedSec <= 0)) {
    throw new Error('A countdown needs a positive planned duration');
  }
  if (input.taskId && input.habitOccurrenceId) throw new Error('A session targets a task or a habit, not both');

  const id = newId();
  const now = clock.now();
  // Decided once at start: blocking on, a selection, and the native side ready (ARCHITECTURE.md §7.4).
  const blockingRequested = await shouldBlockFocusSession(db);
  try {
    const result = await db.transaction(async (tx): Promise<StartSessionResult> => {
      const active = await getActiveSession(tx);
      if (active) return { ok: false, reason: 'already_active', activeSessionId: active.id };
      await insertActiveSession(
        tx,
        {
          id,
          mode: input.mode,
          plannedSec: input.mode === 'countdown' ? input.plannedSec : null,
          categoryId: input.categoryId,
          taskId: input.taskId,
          habitOccurrenceId: input.habitOccurrenceId,
          blockingRequested,
        },
        now,
      );
      await appStateRepo.remove(tx, APP_STATE_KEYS.pendingSummarySessionId);
      await appStateRepo.remove(tx, APP_STATE_KEYS.activeBreak);
      return { ok: true, sessionId: id };
    });
    if (result.ok) {
      dataEvents.emit('sessions');
      await syncTimerNotifications(db, clock);
      await syncBlockerQuietly(db, clock);
    }
    return result;
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
    const active = await getActiveSession(db);
    if (!active) throw error;
    return { ok: false, reason: 'already_active', activeSessionId: active.id };
  }
}

/** Idempotent: pausing a session that is not running changes nothing. */
export async function pauseSession(db: SqlDb, clock: Clock, newId: IdGenerator, sessionId: string): Promise<void> {
  const now = clock.now();
  await db.transaction(async (tx) => {
    if ((await markPaused(tx, sessionId, now)) === 1) await insertPause(tx, newId(), sessionId, now);
  });
  dataEvents.emit('sessions');
  await syncTimerNotifications(db, clock);
  await syncBlockerQuietly(db, clock);
}

/** Idempotent: resuming a session that is not paused changes nothing. */
export async function resumeSession(db: SqlDb, clock: Clock, sessionId: string): Promise<void> {
  const now = clock.now();
  await db.transaction(async (tx) => {
    if ((await markRunning(tx, sessionId, now)) === 1) await closeOpenPause(tx, sessionId, now);
  });
  dataEvents.emit('sessions');
  await syncTimerNotifications(db, clock);
  await syncBlockerQuietly(db, clock);
}

/** Heartbeat written while the app is in the foreground and when it goes to the background. */
export async function heartbeat(db: SqlDb, clock: Clock): Promise<void> {
  const active = await getActiveSession(db);
  if (active) await touchLastSeen(db, active.id, clock.now());
}

export interface FinishOptions {
  /** Explicit end instant (defaults to now). */
  endAt?: number;
  /** End the session where its cumulative focus reached this many seconds. */
  focusedSec?: number;
  reason?: StopReason | null;
  note?: string | null;
  /** Abandon the session: only allowed while the focus is below `minCountedSec`. */
  discard?: boolean;
}

export interface FinishResult {
  session: Session;
  /** False when the session had already been finalized (nothing was written, no reward). */
  finalizedNow: boolean;
}

/**
 * Atomic, idempotent finalization (ARCHITECTURE.md §5.3). Two concurrent calls produce a single
 * finalization and a single XP row; a failure half-way rolls everything back.
 */
export async function finishSession(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  sessionId: string,
  options: FinishOptions = {},
): Promise<FinishResult> {
  const now = clock.now();
  const result = await db.transaction(async (tx): Promise<FinishResult> => {
    const session = await getSession(tx, sessionId);
    if (!session) throw new Error('Session not found');
    if (session.status !== 'running' && session.status !== 'paused') {
      return { session, finalizedNow: false };
    }

    const pauses = await listPauses(tx, sessionId);
    let requestedEndAt = options.endAt ?? now;
    if (options.focusedSec !== undefined) {
      requestedEndAt = endedAtForFocusedSec(session, pauses, options.focusedSec, now);
    }
    // A countdown never ends after its deadline, even if the app was closed for longer.
    const end = session.status === 'running' ? deadline(session, pauses) : null;
    if (end !== null) requestedEndAt = Math.min(requestedEndAt, end);

    const outcome = resolveFinish(session, pauses, requestedEndAt);
    if (options.discard && outcome.status !== 'discarded') {
      throw new Error('A session of one minute or more cannot be discarded');
    }

    await closeOpenPause(tx, sessionId, outcome.endedAt);
    const changed = await finalizeActiveSession(
      tx,
      sessionId,
      {
        status: outcome.status,
        endedAt: outcome.endedAt,
        focusedSec: outcome.focusedSec,
        stopReason: outcome.status === 'stopped' ? (options.reason ?? null) : null,
        stopNote: outcome.status === 'stopped' ? (options.note ?? null) : null,
      },
      now,
    );
    if (changed !== 1) throw new Error('Session was not active');

    if (outcome.status !== 'discarded') {
      await insertDaySegments(tx, sessionId, splitIntervalsByLocalDay(outcome.intervals));
      const xp = xpForFocusedSec(outcome.focusedSec);
      if (xp > 0) {
        await insertXpOnce(
          tx,
          {
            id: newId(),
            sourceKey: `session:${sessionId}:r0`,
            sessionId,
            amount: xp,
            ruleVersion: PRODUCT.xp.ruleVersion,
          },
          now,
        );
      }
      await appStateRepo.set(tx, APP_STATE_KEYS.pendingSummarySessionId, sessionId, now);
    }

    const updated = await getSession(tx, sessionId);
    if (!updated) throw new Error('Session missing after finalization');
    return { session: updated, finalizedNow: true };
  });
  if (result.finalizedNow) {
    dataEvents.emit('sessions', 'xp');
    const done = result.session;
    track({
      name: 'focus_session_done',
      props: {
        mode: done.mode ?? 'free',
        status: done.status,
        focusedMin: toMinutes(done.focusedSec),
        plannedMin: done.plannedSec === null ? null : toMinutes(done.plannedSec),
      },
    });
  }
  await syncTimerNotifications(db, clock);
  if (result.finalizedNow && result.session.blockingRequested) await recordPomodoroRelease(db, clock, sessionId);
  await syncBlockerQuietly(db, clock);
  return result;
}

export type ReconcileOutcome =
  | { type: 'none' }
  | { type: 'autoCompleted'; sessionId: string }
  | { type: 'confirmStopwatch'; sessionId: string; lastSeenAt: number; elapsedSec: number };

/** Applies the pure reconcile decision to the active session (launch, foreground, deadline tick). */
export async function reconcileActiveSession(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
): Promise<ReconcileOutcome> {
  const session = await getActiveSession(db);
  if (!session) return { type: 'none' };
  const pauses = await listPauses(db, session.id);
  const action = reconcile(session, pauses, clock.now());

  if (action.type === 'autoComplete') {
    const { finalizedNow } = await finishSession(db, clock, newId, session.id, { endAt: action.endedAt });
    return finalizedNow ? { type: 'autoCompleted', sessionId: session.id } : { type: 'none' };
  }
  if (action.type === 'confirmStopwatch') {
    return {
      type: 'confirmStopwatch',
      sessionId: session.id,
      lastSeenAt: action.lastSeenAt,
      elapsedSec: action.elapsedSec,
    };
  }
  return { type: 'none' };
}

export async function rateSession(db: SqlDb, clock: Clock, sessionId: string, rating: number): Promise<void> {
  if (!Number.isInteger(rating) || rating < 1 || rating > PRODUCT.timer.ratingMax) {
    throw new Error(`Rating must be an integer between 1 and ${PRODUCT.timer.ratingMax}`);
  }
  await upsertRating(db, sessionId, rating, clock.now());
  dataEvents.emit('sessions');
}

/** Explicit and idempotent: completing an already completed quest changes nothing. */
export async function completeQuestOfSession(db: SqlDb, clock: Clock, sessionId: string): Promise<boolean> {
  const now = clock.now();
  const session = await getSession(db, sessionId);
  if (!session) return false;
  let changed = false;
  const applied = await db.get<{ quest_progress_applied: number }>(
    'SELECT quest_progress_applied FROM sessions WHERE id = ?',
    [sessionId],
  );
  if (!applied || applied.quest_progress_applied !== 0) return false;
  const minutes = Math.floor((session.focusedSec ?? 0) / 60);
  await db.transaction(async (tx) => {
    if (session.taskId) {
      const task = await getTask(tx, session.taskId);
      if (!task || task.status !== 'open') return;
      const step = contributeTracking(task.tracking.method, task.progress, task.tracking.target, minutes, task.tracking.items);
      if (!step) return;
      await setTaskProgress(tx, task.id, step.progress, step.done, toLocalDate(now), now);
      changed = true;
    } else if (session.habitOccurrenceId) {
      const occurrence = await getOccurrence(tx, session.habitOccurrenceId);
      if (!occurrence || occurrence.status !== 'pending') return;
      const habit = await getHabit(tx, occurrence.habitId);
      if (!habit) return;
      const step = contributeTracking(habit.tracking.method, occurrence.progress, habit.tracking.target, minutes, habit.tracking.items);
      if (!step) return;
      await setOccurrenceProgress(tx, occurrence.id, step.progress, step.done, now);
      changed = true;
    }
    if (changed) {
      await tx.run('UPDATE sessions SET quest_progress_applied = 1 WHERE id = ?', [sessionId]);
    }
  });
  if (changed) {
    await clearPriorityMissionIfInvalid(db, clock);
    dataEvents.emit('quests');
  }
  return changed;
}

export interface QuestTarget {
  taskId: string | null;
  habitOccurrenceId: string | null;
  title: string;
  categoryId: string | null;
  /** True when the quest exists and can still be completed. */
  completable: boolean;
}

/** Resolves the task or habit occurrence a session targets (null when none, or it no longer exists). */
export async function loadQuestTarget(
  db: SqlDb,
  ref: { taskId?: string | null; habitOccurrenceId?: string | null },
): Promise<QuestTarget | null> {
  if (ref.taskId) {
    const task = await getTask(db, ref.taskId);
    if (!task) return null;
    return {
      taskId: task.id,
      habitOccurrenceId: null,
      title: task.title,
      categoryId: task.categoryId,
      completable: task.status === 'open',
    };
  }
  if (ref.habitOccurrenceId) {
    const occurrence = await getOccurrence(db, ref.habitOccurrenceId);
    const habit = occurrence ? await getHabit(db, occurrence.habitId) : null;
    if (!occurrence || !habit) return null;
    return {
      taskId: null,
      habitOccurrenceId: occurrence.id,
      title: habit.title,
      categoryId: habit.categoryId,
      completable: occurrence.status === 'pending',
    };
  }
  return null;
}

export interface SessionSummary {
  session: Session;
  xpEarned: number;
  rating: number | null;
  quest: QuestTarget | null;
}

export async function loadSessionSummary(db: SqlDb, sessionId: string): Promise<SessionSummary | null> {
  const session = await getSession(db, sessionId);
  if (!session) return null;
  return {
    session,
    xpEarned: await xpForSession(db, sessionId),
    rating: await getRating(db, sessionId),
    quest: await loadQuestTarget(db, session),
  };
}

export async function getPendingSummarySessionId(db: SqlDb): Promise<string | null> {
  return appStateRepo.get<string>(db, APP_STATE_KEYS.pendingSummarySessionId);
}

export async function dismissSummary(db: SqlDb): Promise<void> {
  await appStateRepo.remove(db, APP_STATE_KEYS.pendingSummarySessionId);
  dataEvents.emit('sessions');
}

export async function getActiveBreak(db: SqlDb): Promise<ActiveBreak | null> {
  return appStateRepo.get<ActiveBreak>(db, APP_STATE_KEYS.activeBreak);
}

/** A break is only a countdown stored in `app_state`: no session, no focus, no XP. */
export async function startBreak(db: SqlDb, clock: Clock, durationSec: number, kind?: BreakKind): Promise<void> {
  if (durationSec <= 0) throw new Error('A break needs a positive duration');
  await db.transaction(async (tx) => {
    if (await getActiveSession(tx)) throw new Error('Cannot start a break during a session');
    const value: ActiveBreak = kind ? { startedAt: clock.now(), durationSec, kind } : { startedAt: clock.now(), durationSec };
    await appStateRepo.set(tx, APP_STATE_KEYS.activeBreak, value, clock.now());
    await appStateRepo.remove(tx, APP_STATE_KEYS.pendingSummarySessionId);
  });
  dataEvents.emit('sessions');
  await syncTimerNotifications(db, clock);
  await syncBlockerQuietly(db, clock);
}

export async function endBreak(db: SqlDb, clock: Clock): Promise<void> {
  await appStateRepo.remove(db, APP_STATE_KEYS.activeBreak);
  dataEvents.emit('sessions');
  await syncTimerNotifications(db, clock);
  await syncBlockerQuietly(db, clock);
}

export interface ManualSessionInput extends ManualEntryInput {
  categoryId: string | null;
  taskId: string | null;
  habitOccurrenceId: string | null;
  /** The entry may overlap another session, but only once the user has been warned. */
  allowOverlap: boolean;
}

export type ManualSessionResult =
  | { ok: true; sessionId: string }
  | { ok: false; error: EditError | 'overlap' };

/**
 * Manual entry (date, start, duration, category, quest): one finished `source = 'manual'` session.
 * Never in the future; an overlap with another session is refused until `allowOverlap` is set.
 * Earns XP like a timer session when `PRODUCT.xp.manualEntriesEarnXp`.
 */
export async function createManualSession(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  input: ManualSessionInput,
): Promise<ManualSessionResult> {
  if (input.taskId && input.habitOccurrenceId) throw new Error('A session targets a task or a habit, not both');
  const now = clock.now();
  const plan = planManualEntry(input, now);
  if (!plan.ok) return plan;

  const id = newId();
  const result = await db.transaction(async (tx): Promise<ManualSessionResult> => {
    if (!input.allowOverlap && (await countOverlappingSessions(tx, plan.startedAt, plan.endedAt)) > 0) {
      return { ok: false, error: 'overlap' };
    }
    await insertManualSession(
      tx,
      {
        id,
        startedAt: plan.startedAt,
        endedAt: plan.endedAt,
        focusedSec: plan.focusedSec,
        categoryId: input.categoryId,
        taskId: input.taskId,
        habitOccurrenceId: input.habitOccurrenceId,
      },
      now,
    );
    await insertDaySegments(tx, id, plan.segments);
    const xp = PRODUCT.xp.manualEntriesEarnXp ? xpForFocusedSec(plan.focusedSec) : 0;
    if (xp > 0) {
      await insertXpOnce(
        tx,
        { id: newId(), sourceKey: `session:${id}:r0`, sessionId: id, amount: xp, ruleVersion: PRODUCT.xp.ruleVersion },
        now,
      );
    }
    return { ok: true, sessionId: id };
  });
  if (result.ok) dataEvents.emit('sessions', 'xp');
  return result;
}

export interface CorrectionInput {
  focusedSec: number;
  categoryId: string | null;
}

export type CorrectionResult =
  | { ok: true; changed: boolean; xpDelta: number }
  | { ok: false; error: EditError | 'not_found' };

/**
 * Corrects the duration and/or the category of a finished session, atomically: audit row
 * (`session_corrections`, revision + 1, before/after), `is_corrected = 1` (the session leaves the
 * Mental axis), day segments recomputed, and an XP adjustment `session:<id>:r<revision>` so that
 * the session's total XP equals the XP of its new duration, never more than the timer first paid.
 */
export async function correctSession(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  sessionId: string,
  input: CorrectionInput,
): Promise<CorrectionResult> {
  const now = clock.now();
  const result = await db.transaction(async (tx): Promise<CorrectionResult> => {
    const session = await getSession(tx, sessionId);
    if (!session || (session.status !== 'completed' && session.status !== 'stopped')) {
      return { ok: false, error: 'not_found' };
    }
    const unchanged = session.focusedSec === input.focusedSec && session.categoryId === input.categoryId;
    if (unchanged) return { ok: true, changed: false, xpDelta: 0 };

    const plan = planCorrection(session.startedAt, input.focusedSec, now);
    if (!plan.ok) return plan;

    const revision = await nextCorrectionRevision(tx, sessionId);
    await insertCorrectionAudit(
      tx,
      {
        id: newId(),
        sessionId,
        revision,
        before: { focusedSec: session.focusedSec, endedAt: session.endedAt, categoryId: session.categoryId },
        after: { focusedSec: plan.focusedSec, endedAt: plan.endedAt, categoryId: input.categoryId },
      },
      now,
    );
    await applySessionCorrection(
      tx,
      sessionId,
      { endedAt: plan.endedAt, focusedSec: plan.focusedSec, categoryId: input.categoryId },
      now,
    );
    await deleteDaySegments(tx, sessionId);
    await insertDaySegments(tx, sessionId, plan.segments);

    // Capped at what the session first earned (`r0`): corrections never mint XP.
    const recorded = (await listXpTransactions(tx, sessionId)).find((row) => row.sourceKey === `session:${sessionId}:r0`);
    const delta = xpDelta(await xpForSession(tx, sessionId), plan.focusedSec, recorded?.amount ?? 0);
    if (delta !== 0) {
      await insertXpOnce(
        tx,
        { id: newId(), sourceKey: `session:${sessionId}:r${revision}`, sessionId, amount: delta, ruleVersion: PRODUCT.xp.ruleVersion },
        now,
      );
    }
    return { ok: true, changed: true, xpDelta: delta };
  });
  if (result.ok && result.changed) dataEvents.emit('sessions', 'xp');
  return result;
}