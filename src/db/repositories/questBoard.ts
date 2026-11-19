import type { TimerSessionFact } from '../../domain/questBoard';
import type { EpochMs, HabitOccurrence, LocalDate } from '../../domain/types';
import type { SqlDb } from '../SqlDb';

/**
 * Finished timer sessions started in `[from, to)`. Manual entries and corrected sessions are left
 * out: their duration was typed in, not measured.
 */
export async function listTimerSessionFacts(db: SqlDb, from: EpochMs, to: EpochMs): Promise<TimerSessionFact[]> {
  const rows = await db.all<{ started_at: number; focused_sec: number }>(
    `SELECT started_at, focused_sec FROM sessions
     WHERE source = 'timer' AND status IN ('completed', 'stopped') AND is_corrected = 0
       AND started_at >= ? AND started_at < ?
     ORDER BY started_at`,
    [from, to],
  );
  return rows.map((row) => ({ startedAt: row.started_at, focusedSec: row.focused_sec }));
}

/** Done habit occurrences of the local days `[from, to]`. */
export async function listHabitChecks(
  db: SqlDb,
  from: LocalDate,
  to: LocalDate,
): Promise<Pick<HabitOccurrence, 'localDate' | 'completedAt'>[]> {
  const rows = await db.all<{ local_date: string; completed_at: number }>(
    `SELECT local_date, completed_at FROM habit_occurrences
     WHERE status = 'done' AND completed_at IS NOT NULL AND local_date BETWEEN ? AND ?`,
    [from, to],
  );
  return rows.map((row) => ({ localDate: row.local_date as LocalDate, completedAt: row.completed_at }));
}
