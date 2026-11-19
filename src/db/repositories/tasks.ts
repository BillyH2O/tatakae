import { PRODUCT } from '../../config/product';
import { resolveHabitStyle } from '../../domain/habitStyle';
import { resolveTracking, storedTrackingUnit, type Tracking } from '../../domain/tracking';
import type { LocalDate, Task, TaskPriority } from '../../domain/types';
import type { SqlDb } from '../SqlDb';
import { type TaskRow, toTask } from '../rows';

export async function listTasks(db: SqlDb): Promise<Task[]> {
  const rows = await db.all<TaskRow>('SELECT * FROM tasks ORDER BY created_at, id');
  return rows.map(toTask);
}

export async function getTask(db: SqlDb, id: string): Promise<Task | null> {
  const row = await db.get<TaskRow>('SELECT * FROM tasks WHERE id = ?', [id]);
  return row ? toTask(row) : null;
}

export interface NewTask {
  id: string;
  title: string;
  categoryId: string | null;
  dueDate: LocalDate | null;
  priority: TaskPriority;
  tracking?: Tracking;
  /** Defaults to the habit default look, like tasks made before tasks had one. */
  color?: string;
  icon?: string;
  image?: string | null;
}

export async function createTask(db: SqlDb, input: NewTask, now: number): Promise<void> {
  const tracking = resolveTracking(input.tracking ?? {});
  await db.run(
    `INSERT INTO tasks (
       id, title, category_id, due_date, priority, status,
       tracking_method, tracking_target, tracking_unit, color, icon, image, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.id,
      input.title.trim(),
      input.categoryId,
      input.dueDate,
      input.priority,
      tracking.method,
      tracking.target,
      storedTrackingUnit(tracking),
      input.color ?? PRODUCT.habits.defaultColor,
      input.icon ?? PRODUCT.habits.defaultIcon,
      input.image ?? null,
      now,
      now,
    ],
  );
}

export async function updateTask(
  db: SqlDb,
  id: string,
  patch: {
    title?: string;
    color?: string;
    icon?: string;
    image?: string | null;
    categoryId?: string | null;
    dueDate?: LocalDate | null;
    priority?: TaskPriority;
    tracking?: Tracking;
  },
  now: number,
): Promise<void> {
  const current = await getTask(db, id);
  if (!current) throw new Error('Task not found');
  const tracking = resolveTracking(patch.tracking ?? current.tracking);
  const style = resolveHabitStyle({ color: patch.color ?? current.color, icon: patch.icon ?? current.icon });
  await db.run(
    `UPDATE tasks SET title = ?, color = ?, icon = ?, image = ?, category_id = ?, due_date = ?, priority = ?,
       tracking_method = ?, tracking_target = ?, tracking_unit = ?, updated_at = ? WHERE id = ?`,
    [
      (patch.title ?? current.title).trim(),
      style.color,
      style.icon,
      patch.image === undefined ? (current.image ?? null) : patch.image,
      patch.categoryId === undefined ? current.categoryId : patch.categoryId,
      patch.dueDate === undefined ? current.dueDate : patch.dueDate,
      patch.priority ?? current.priority,
      tracking.method,
      tracking.target,
      storedTrackingUnit(tracking),
      now,
      id,
    ],
  );
}

export async function setTaskProgress(
  db: SqlDb,
  id: string,
  progress: number,
  done: boolean,
  completedLocalDate: LocalDate,
  now: number,
): Promise<void> {
  if (done) {
    await db.run(
      `UPDATE tasks SET status = 'done', progress = ?, completed_at = ?, completed_local_date = ?, updated_at = ?
       WHERE id = ? AND status <> 'archived'`,
      [progress, now, completedLocalDate, now, id],
    );
    return;
  }
  await db.run(
    `UPDATE tasks SET status = 'open', progress = ?, completed_at = NULL, completed_local_date = NULL, updated_at = ?
     WHERE id = ? AND status <> 'archived'`,
    [progress, now, id],
  );
}

export async function completeTask(db: SqlDb, id: string, completedLocalDate: LocalDate, now: number): Promise<void> {
  await db.run(
    `UPDATE tasks SET status = 'done', completed_at = ?, completed_local_date = ?, updated_at = ?
     WHERE id = ? AND status = 'open'`,
    [now, completedLocalDate, now, id],
  );
}

export async function reopenTask(db: SqlDb, id: string, now: number): Promise<void> {
  await db.run(
    `UPDATE tasks SET status = 'open', progress = 0, completed_at = NULL, completed_local_date = NULL, updated_at = ?
     WHERE id = ? AND status = 'done'`,
    [now, id],
  );
}

export async function archiveTask(db: SqlDb, id: string, now: number): Promise<void> {
  await db.run(`UPDATE tasks SET status = 'archived', updated_at = ? WHERE id = ?`, [now, id]);
}
