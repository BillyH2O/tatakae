import type { CategoryActivity } from '../../domain/categoryStats';
import { startOfLocalDay } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import type { SqlDb } from '../SqlDb';

/**
 * Activity per category feeding the character stats: timer XP of its sessions, ticked habit
 * occurrences and finished tasks. With `before`, only what happened before that local day counts.
 */
export async function listCategoryActivity(
  db: SqlDb,
  before?: LocalDate,
): Promise<Map<string, CategoryActivity>> {
  const cutMs = before ? startOfLocalDay(before) : null;
  const [xp, habits, tasks] = await Promise.all([
    db.all<{ category_id: string; total: number }>(
      `SELECT s.category_id, COALESCE(SUM(x.amount), 0) AS total
       FROM xp_transactions x JOIN sessions s ON s.id = x.session_id
       WHERE s.category_id IS NOT NULL ${cutMs === null ? '' : 'AND x.created_at < ?'}
       GROUP BY s.category_id`,
      cutMs === null ? [] : [cutMs],
    ),
    db.all<{ category_id: string; total: number }>(
      `SELECT h.category_id, COUNT(*) AS total
       FROM habit_occurrences o JOIN habits h ON h.id = o.habit_id
       WHERE o.status = 'done' AND h.category_id IS NOT NULL ${before ? 'AND o.local_date < ?' : ''}
       GROUP BY h.category_id`,
      before ? [before] : [],
    ),
    db.all<{ category_id: string; total: number }>(
      `SELECT category_id, COUNT(*) AS total FROM tasks
       WHERE status = 'done' AND category_id IS NOT NULL ${before ? 'AND completed_local_date < ?' : ''}
       GROUP BY category_id`,
      before ? [before] : [],
    ),
  ]);
  const out = new Map<string, CategoryActivity>();
  const entry = (id: string) => {
    let current = out.get(id);
    if (!current) {
      current = { focusXp: 0, habitsDone: 0, tasksDone: 0 };
      out.set(id, current);
    }
    return current;
  };
  for (const row of xp) entry(row.category_id).focusXp = row.total;
  for (const row of habits) entry(row.category_id).habitsDone = row.total;
  for (const row of tasks) entry(row.category_id).tasksDone = row.total;
  return out;
}
