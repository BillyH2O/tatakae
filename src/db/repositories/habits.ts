import { isoWeekday } from '../../domain/time/localDate';
import { maskHasWeekday } from '../../domain/habits';
import { resolveHabitStyle } from '../../domain/habitStyle';
import { resolveTracking, storedTrackingUnit, type Tracking } from '../../domain/tracking';
import type { Habit, HabitOccurrence, HabitPolarity, LocalDate } from '../../domain/types';
import type { SqlDb } from '../SqlDb';
import { type HabitRow, type OccurrenceRow, toHabit, toOccurrence } from '../rows';

export async function listHabits(db: SqlDb, options: { includeArchived?: boolean } = {}): Promise<Habit[]> {
  const where = options.includeArchived ? '' : "WHERE status = 'active'";
  const rows = await db.all<HabitRow>(`SELECT * FROM habits ${where} ORDER BY created_at, id`);
  return rows.map(toHabit);
}

export async function getHabit(db: SqlDb, id: string): Promise<Habit | null> {
  const row = await db.get<HabitRow>('SELECT * FROM habits WHERE id = ?', [id]);
  return row ? toHabit(row) : null;
}

export interface NewHabit {
  id: string;
  title: string;
  /** Optional: an invalid or missing value becomes the default look. */
  color?: string;
  icon?: string;
  image?: string | null;
  categoryId: string | null;
  weekdaysMask: number;
  reminderTime: string | null;
  startLocalDate: LocalDate;
  tracking?: Tracking;
  /** Defaults to `build`. A `quit` habit is always checked yes / no. */
  polarity?: HabitPolarity;
}

export async function createHabit(db: SqlDb, input: NewHabit, now: number): Promise<void> {
  const style = resolveHabitStyle(input);
  const polarity: HabitPolarity = input.polarity === 'quit' ? 'quit' : 'build';
  const tracking = resolveTracking(polarity === 'quit' ? { method: 'yes_no' } : (input.tracking ?? {}));
  await db.run(
    `INSERT INTO habits (
       id, title, color, icon, image, category_id, weekdays_mask, reminder_time, status, start_local_date,
       tracking_method, tracking_target, tracking_unit, polarity, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.id,
      input.title.trim(),
      style.color,
      style.icon,
      input.image ?? null,
      input.categoryId,
      input.weekdaysMask,
      input.reminderTime,
      input.startLocalDate,
      tracking.method,
      tracking.target,
      storedTrackingUnit(tracking),
      polarity,
      now,
      now,
    ],
  );
}

export async function updateHabit(
  db: SqlDb,
  id: string,
  patch: {
    title?: string;
    color?: string;
    icon?: string;
    image?: string | null;
    categoryId?: string | null;
    weekdaysMask?: number;
    reminderTime?: string | null;
    tracking?: Tracking;
  },
  now: number,
): Promise<void> {
  const current = await getHabit(db, id);
  if (!current) throw new Error('Habit not found');
  const style = resolveHabitStyle({ color: patch.color ?? current.color, icon: patch.icon ?? current.icon });
  const tracking = resolveTracking(patch.tracking ?? current.tracking);
  await db.run(
    `UPDATE habits SET title = ?, color = ?, icon = ?, image = ?, category_id = ?, weekdays_mask = ?, reminder_time = ?,
       tracking_method = ?, tracking_target = ?, tracking_unit = ?, updated_at = ? WHERE id = ?`,
    [
      (patch.title ?? current.title).trim(),
      style.color,
      style.icon,
      patch.image === undefined ? (current.image ?? null) : patch.image,
      patch.categoryId === undefined ? current.categoryId : patch.categoryId,
      patch.weekdaysMask ?? current.weekdaysMask,
      patch.reminderTime === undefined ? current.reminderTime : patch.reminderTime,
      tracking.method,
      tracking.target,
      storedTrackingUnit(tracking),
      now,
      id,
    ],
  );
}

export async function archiveHabit(db: SqlDb, id: string, archivedLocalDate: LocalDate, now: number): Promise<void> {
  await db.run(
    `UPDATE habits SET status = 'archived', archived_local_date = ?, updated_at = ? WHERE id = ?`,
    [archivedLocalDate, now, id],
  );
}

export async function listOccurrencesBetween(
  db: SqlDb,
  from: LocalDate,
  to: LocalDate,
): Promise<HabitOccurrence[]> {
  const rows = await db.all<OccurrenceRow>(
    'SELECT * FROM habit_occurrences WHERE local_date BETWEEN ? AND ? ORDER BY local_date, id',
    [from, to],
  );
  return rows.map(toOccurrence);
}

export async function listOccurrencesForDate(db: SqlDb, date: LocalDate): Promise<HabitOccurrence[]> {
  const rows = await db.all<OccurrenceRow>(
    'SELECT * FROM habit_occurrences WHERE local_date = ? ORDER BY created_at, id',
    [date],
  );
  return rows.map(toOccurrence);
}

export async function listOccurrencesForHabit(db: SqlDb, habitId: string): Promise<HabitOccurrence[]> {
  const rows = await db.all<OccurrenceRow>(
    'SELECT * FROM habit_occurrences WHERE habit_id = ? ORDER BY local_date, id',
    [habitId],
  );
  return rows.map(toOccurrence);
}

export async function getOccurrence(db: SqlDb, id: string): Promise<HabitOccurrence | null> {
  const row = await db.get<OccurrenceRow>('SELECT * FROM habit_occurrences WHERE id = ?', [id]);
  return row ? toOccurrence(row) : null;
}

export async function insertOccurrencesIgnore(
  db: SqlDb,
  rows: { id: string; habitId: string; localDate: LocalDate }[],
  now: number,
): Promise<number> {
  let inserted = 0;
  for (const row of rows) {
    const result = await db.run(
      `INSERT OR IGNORE INTO habit_occurrences (id, habit_id, local_date, status, created_at, updated_at)
       VALUES (?, ?, ?, 'pending', ?, ?)`,
      [row.id, row.habitId, row.localDate, now, now],
    );
    inserted += result.changes;
  }
  return inserted;
}

/** Pending future occurrences without a linked session. Past rows are never deleted here. */
export async function deleteFuturePendingOccurrences(
  db: SqlDb,
  habitId: string,
  afterDate: LocalDate,
  weekdaysMask: number,
): Promise<void> {
  // One read for the candidates (linked ones excluded in SQL), one delete for the lot.
  const rows = await db.all<{ id: string; local_date: string }>(
    `SELECT o.id, o.local_date FROM habit_occurrences o
     WHERE o.habit_id = ? AND o.local_date > ? AND o.status = 'pending'
       AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.habit_occurrence_id = o.id)`,
    [habitId, afterDate],
  );
  const ids = rows
    .filter((row) => !maskHasWeekday(weekdaysMask, isoWeekday(row.local_date as LocalDate)))
    .map((row) => row.id);
  // Chunked to stay under SQLite's bound-parameter limit.
  for (let start = 0; start < ids.length; start += 500) {
    const chunk = ids.slice(start, start + 500);
    await db.run(`DELETE FROM habit_occurrences WHERE id IN (${chunk.map(() => '?').join(', ')})`, chunk);
  }
}

export async function setOccurrenceProgress(
  db: SqlDb,
  id: string,
  progress: number,
  done: boolean,
  now: number,
): Promise<void> {
  if (done) {
    await db.run(
      `UPDATE habit_occurrences SET status = 'done', progress = ?, completed_at = ?, updated_at = ? WHERE id = ?`,
      [progress, now, now, id],
    );
    return;
  }
  await db.run(
    `UPDATE habit_occurrences SET status = 'pending', progress = ?, completed_at = NULL, updated_at = ? WHERE id = ?`,
    [progress, now, id],
  );
}

export async function completeOccurrence(db: SqlDb, id: string, now: number): Promise<void> {
  await db.run(
    `UPDATE habit_occurrences SET status = 'done', completed_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'`,
    [now, now, id],
  );
}

export async function reopenOccurrence(db: SqlDb, id: string, now: number): Promise<void> {
  await db.run(
    `UPDATE habit_occurrences SET status = 'pending', progress = 0, completed_at = NULL, updated_at = ? WHERE id = ? AND status = 'done'`,
    [now, id],
  );
}
