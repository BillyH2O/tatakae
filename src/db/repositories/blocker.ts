import { DEFAULT_SELECTION_ID } from '../../domain/blocker/rules';
import type { BlockEntry } from '../../domain/blocker/stats';
import type {
  BlockerLimit,
  BlockerSchedule,
  BlockerSelection,
  BlockerSession,
  BlockerSessionStatus,
} from '../../domain/blocker/types';
import type { SqlDb } from '../SqlDb';

interface SelectionRow {
  id: string;
  name: string;
  packages_json: string;
  app_count: number;
  category_count: number;
  domain_count: number;
  is_family: number;
  during_pomodoro: number;
  icon: string | null;
  updated_at: number;
}

interface SessionRow {
  id: string;
  selection_id: string;
  status: BlockerSessionStatus;
  started_at: number;
  planned_end_at: number;
  ended_at: number | null;
  app_count: number;
  native_confirmed: number;
  failure_detail: string | null;
}

interface ScheduleRow {
  id: string;
  name: string;
  weekdays_mask: number;
  start_minute: number;
  end_minute: number;
  selection_id: string;
  enabled: number;
  skip_until: number | null;
}

interface LimitRow {
  id: string;
  selection_id: string;
  limit_min: number;
  enabled: number;
}

function parsePackages(json: string): string[] {
  try {
    const value = JSON.parse(json) as unknown;
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

const toSelection = (row: SelectionRow): BlockerSelection => ({
  id: row.id,
  name: row.name,
  packages: parsePackages(row.packages_json),
  appCount: row.app_count,
  categoryCount: row.category_count,
  domainCount: row.domain_count,
  isFamily: row.is_family === 1,
  duringPomodoro: row.during_pomodoro === 1,
  icon: row.icon ?? null,
  updatedAt: row.updated_at,
});

const toSession = (row: SessionRow): BlockerSession => ({
  id: row.id,
  selectionId: row.selection_id,
  status: row.status,
  startedAt: row.started_at,
  plannedEndAt: row.planned_end_at,
  endedAt: row.ended_at,
  appCount: row.app_count,
  nativeConfirmed: row.native_confirmed === 1,
  failureDetail: row.failure_detail,
});

const toSchedule = (row: ScheduleRow): BlockerSchedule => ({
  id: row.id,
  name: row.name,
  weekdaysMask: row.weekdays_mask,
  startMinute: row.start_minute,
  endMinute: row.end_minute,
  selectionId: row.selection_id,
  enabled: row.enabled === 1,
  skipUntil: row.skip_until,
});

const toLimit = (row: LimitRow): BlockerLimit => ({
  id: row.id,
  selectionId: row.selection_id,
  limitMin: row.limit_min,
  enabled: row.enabled === 1,
});

// --- Selections -------------------------------------------------------------------------------

export async function listBlockerSelections(db: SqlDb): Promise<BlockerSelection[]> {
  return (await db.all<SelectionRow>('SELECT * FROM blocker_selections ORDER BY created_at')).map(toSelection);
}

export async function getBlockerSelection(db: SqlDb, id: string): Promise<BlockerSelection | null> {
  const row = await db.get<SelectionRow>('SELECT * FROM blocker_selections WHERE id = ?', [id]);
  return row ? toSelection(row) : null;
}

export interface SelectionInput {
  id: string;
  name: string;
  packages: readonly string[];
  appCount: number;
  categoryCount: number;
  domainCount: number;
}

/**
 * Saves the apps of a selection. The name and the family flag are only set when the row is
 * created (the main list is always a family); `saveBlockerFamily` changes them afterwards.
 */
export async function upsertBlockerSelection(db: SqlDb, input: SelectionInput, now: number): Promise<void> {
  const packages = [...new Set(input.packages)].sort();
  const family = input.id === DEFAULT_SELECTION_ID ? 1 : 0;
  await db.run(
    `INSERT INTO blocker_selections (id, name, packages_json, app_count, category_count, domain_count, is_family, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET packages_json = excluded.packages_json,
       app_count = excluded.app_count, category_count = excluded.category_count,
       domain_count = excluded.domain_count, updated_at = excluded.updated_at`,
    [input.id, input.name, JSON.stringify(packages), input.appCount, input.categoryCount, input.domainCount, family, now, now],
  );
}

/** Creates a family (an empty selection) or renames one; an existing selection becomes a family. */
export async function saveBlockerFamily(db: SqlDb, input: { id: string; name: string }, now: number): Promise<void> {
  await db.run(
    `INSERT INTO blocker_selections (id, name, is_family, created_at, updated_at) VALUES (?, ?, 1, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, is_family = 1, updated_at = excluded.updated_at`,
    [input.id, input.name, now, now],
  );
}

/**
 * The icon on a seal's card (null = default). The main list is shown before it has a row, so its
 * row is created here when missing (named after its id, like `upsertBlockerSelection`).
 */
export async function setBlockerFamilyIcon(db: SqlDb, id: string, icon: string | null, now: number): Promise<void> {
  await db.run(
    `INSERT INTO blocker_selections (id, name, is_family, icon, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET icon = excluded.icon, updated_at = excluded.updated_at`,
    [id, id, icon, now, now],
  );
}

/**
 * Whether a family also blocks during Pomodoro focus. The main list is shown before it has a row,
 * so its row is created here when missing (named after its id, like `upsertBlockerSelection`).
 */
export async function setBlockerFamilyPomodoro(db: SqlDb, id: string, on: boolean, now: number): Promise<void> {
  await db.run(
    `INSERT INTO blocker_selections (id, name, is_family, during_pomodoro, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET during_pomodoro = excluded.during_pomodoro, updated_at = excluded.updated_at`,
    [id, id, on ? 1 : 0, now, now],
  );
}

/** Removes a family from the list. The row stays while past sessions still point at it. */
export async function retireBlockerFamily(db: SqlDb, id: string, now: number): Promise<void> {
  await db.run('UPDATE blocker_selections SET is_family = 0, updated_at = ? WHERE id = ?', [now, id]);
}

/** Only deletes a selection nothing references (schedules, limits, sessions keep theirs). */
export async function deleteBlockerSelectionIfUnused(db: SqlDb, id: string): Promise<boolean> {
  const result = await db.run(
    `DELETE FROM blocker_selections WHERE id = ?
       AND NOT EXISTS (SELECT 1 FROM blocker_schedules WHERE selection_id = ?)
       AND NOT EXISTS (SELECT 1 FROM blocker_limits WHERE selection_id = ?)
       AND NOT EXISTS (SELECT 1 FROM blocker_sessions WHERE selection_id = ?)`,
    [id, id, id, id],
  );
  return result.changes === 1;
}

// --- Manual sessions --------------------------------------------------------------------------

export async function getActiveBlockerSession(db: SqlDb): Promise<BlockerSession | null> {
  const row = await db.get<SessionRow>('SELECT * FROM blocker_sessions WHERE active_slot = 1');
  return row ? toSession(row) : null;
}

export async function getBlockerSession(db: SqlDb, id: string): Promise<BlockerSession | null> {
  const row = await db.get<SessionRow>('SELECT * FROM blocker_sessions WHERE id = ?', [id]);
  return row ? toSession(row) : null;
}

export interface NewBlockerSession {
  id: string;
  selectionId: string;
  startedAt: number;
  plannedEndAt: number;
  appCount: number;
}

/** Throws a UNIQUE violation when another manual session is active (one at a time). */
export async function insertActiveBlockerSession(db: SqlDb, input: NewBlockerSession, now: number): Promise<void> {
  await db.run(
    `INSERT INTO blocker_sessions (id, selection_id, status, active_slot, started_at, planned_end_at, app_count,
       native_confirmed, created_at, updated_at)
     VALUES (?, ?, 'active', 1, ?, ?, ?, 0, ?, ?)`,
    [input.id, input.selectionId, input.startedAt, input.plannedEndAt, input.appCount, now, now],
  );
}

export async function markBlockerSessionConfirmed(db: SqlDb, id: string, now: number): Promise<void> {
  await db.run(
    'UPDATE blocker_sessions SET native_confirmed = 1, updated_at = ? WHERE id = ? AND native_confirmed = 0',
    [now, id],
  );
}

/** Idempotent: only an active row changes; returns the number of rows changed (0 or 1). */
export async function closeBlockerSession(
  db: SqlDb,
  id: string,
  input: { status: Exclude<BlockerSessionStatus, 'active'>; endedAt: number; failureDetail?: string | null },
  now: number,
): Promise<number> {
  const result = await db.run(
    `UPDATE blocker_sessions SET status = ?, active_slot = NULL, ended_at = ?, failure_detail = COALESCE(?, failure_detail),
       updated_at = ? WHERE id = ? AND active_slot = 1`,
    [input.status, input.endedAt, input.failureDetail ?? null, now, id],
  );
  return result.changes;
}

export async function listBlockerSessions(db: SqlDb, limit: number, offset = 0): Promise<BlockerSession[]> {
  const rows = await db.all<SessionRow>(
    'SELECT * FROM blocker_sessions ORDER BY started_at DESC LIMIT ? OFFSET ?',
    [limit, offset],
  );
  return rows.map(toSession);
}

/**
 * Enforced blocking stretches since `from`: manual sessions the native side confirmed, and
 * Pomodoro sessions whose restriction was confirmed (`blocking_events` apply with confirmation).
 * The active manual session is returned with `endedAt = now`.
 */
export async function listBlockEntries(db: SqlDb, from: number, now: number): Promise<BlockEntry[]> {
  const manual = await db.all<SessionRow>(
    `SELECT * FROM blocker_sessions
     WHERE native_confirmed = 1 AND status <> 'failed' AND COALESCE(ended_at, ?) >= ?`,
    [now, from],
  );
  const pomodoro = await db.all<{
    id: string;
    started_at: number;
    ended_at: number;
    focused_sec: number;
    status: 'completed' | 'stopped';
  }>(
    `SELECT s.id, s.started_at, s.ended_at, s.focused_sec, s.status FROM sessions s
     WHERE s.blocking_requested = 1 AND s.status IN ('completed', 'stopped') AND s.ended_at >= ?
       AND EXISTS (SELECT 1 FROM blocking_events e WHERE e.session_id = s.id AND e.action = 'apply' AND e.native_confirmed = 1)`,
    [from],
  );
  return [
    ...manual.map(
      (row): BlockEntry => ({
        id: row.id,
        source: 'manual',
        startedAt: row.started_at,
        endedAt: row.ended_at ?? Math.min(now, row.planned_end_at),
        durationSec: null,
        outcome: row.status === 'active' ? 'active' : row.status === 'completed' ? 'completed' : 'ended_early',
      }),
    ),
    ...pomodoro.map(
      (row): BlockEntry => ({
        id: row.id,
        source: 'pomodoro',
        startedAt: row.started_at,
        endedAt: row.ended_at,
        durationSec: row.focused_sec,
        outcome: row.status === 'completed' ? 'completed' : 'ended_early',
      }),
    ),
  ];
}

/** "Reset statistics": history only. Selections, schedules, limits and the active session stay. */
export async function deleteFinishedBlockerHistory(db: SqlDb): Promise<number> {
  const result = await db.run("DELETE FROM blocker_sessions WHERE status <> 'active'");
  await db.run(
    `DELETE FROM blocking_events WHERE session_id IS NULL
       OR session_id IN (SELECT id FROM sessions WHERE status NOT IN ('running', 'paused'))`,
  );
  return result.changes;
}

// --- Schedules --------------------------------------------------------------------------------

export async function listBlockerSchedules(db: SqlDb): Promise<BlockerSchedule[]> {
  return (await db.all<ScheduleRow>('SELECT * FROM blocker_schedules ORDER BY start_minute, created_at')).map(toSchedule);
}

export async function getBlockerSchedule(db: SqlDb, id: string): Promise<BlockerSchedule | null> {
  const row = await db.get<ScheduleRow>('SELECT * FROM blocker_schedules WHERE id = ?', [id]);
  return row ? toSchedule(row) : null;
}

export async function upsertBlockerSchedule(db: SqlDb, schedule: BlockerSchedule, now: number): Promise<void> {
  await db.run(
    `INSERT INTO blocker_schedules (id, name, weekdays_mask, start_minute, end_minute, selection_id, enabled, skip_until,
       created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, weekdays_mask = excluded.weekdays_mask,
       start_minute = excluded.start_minute, end_minute = excluded.end_minute, selection_id = excluded.selection_id,
       enabled = excluded.enabled, skip_until = excluded.skip_until, updated_at = excluded.updated_at`,
    [
      schedule.id,
      schedule.name,
      schedule.weekdaysMask,
      schedule.startMinute,
      schedule.endMinute,
      schedule.selectionId,
      schedule.enabled ? 1 : 0,
      schedule.skipUntil,
      now,
      now,
    ],
  );
}

export async function deleteBlockerSchedule(db: SqlDb, id: string): Promise<void> {
  await db.run('DELETE FROM blocker_schedules WHERE id = ?', [id]);
}

// --- Limits -----------------------------------------------------------------------------------

export async function listBlockerLimits(db: SqlDb): Promise<BlockerLimit[]> {
  return (await db.all<LimitRow>('SELECT * FROM blocker_limits ORDER BY created_at')).map(toLimit);
}

export async function upsertBlockerLimit(db: SqlDb, limit: BlockerLimit, now: number): Promise<void> {
  await db.run(
    `INSERT INTO blocker_limits (id, selection_id, limit_min, enabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET selection_id = excluded.selection_id, limit_min = excluded.limit_min,
       enabled = excluded.enabled, updated_at = excluded.updated_at`,
    [limit.id, limit.selectionId, limit.limitMin, limit.enabled ? 1 : 0, now, now],
  );
}

export async function deleteBlockerLimit(db: SqlDb, id: string): Promise<void> {
  await db.run('DELETE FROM blocker_limits WHERE id = ?', [id]);
}

// --- Pomodoro blocking events -----------------------------------------------------------------

export async function insertBlockingEvent(
  db: SqlDb,
  input: {
    id: string;
    sessionId: string | null;
    action: 'apply' | 'release' | 'reconcile_release' | 'error';
    nativeConfirmed: boolean;
    detail: string | null;
  },
  now: number,
): Promise<void> {
  await db.run(
    `INSERT INTO blocking_events (id, session_id, action, native_confirmed, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [input.id, input.sessionId, input.action, input.nativeConfirmed ? 1 : 0, input.detail, now],
  );
}

/** Whether a confirmed 'apply' is already recorded for this Pomodoro session (write once). */
export async function hasConfirmedApply(db: SqlDb, sessionId: string): Promise<boolean> {
  const row = await db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM blocking_events WHERE session_id = ? AND action = 'apply' AND native_confirmed = 1",
    [sessionId],
  );
  return (row?.n ?? 0) > 0;
}
