import type { Category } from '../../domain/types';
import type { SqlDb } from '../SqlDb';
import { type CategoryRow, toCategory } from '../rows';

/**
 * The 8 categories are fixed (migration 024): never created, renamed or deleted. The player can
 * only hide one (`archived_at`, history stays readable) and reorder them.
 */
export async function listCategories(
  db: SqlDb,
  options: { includeArchived?: boolean } = {},
): Promise<Category[]> {
  const where = options.includeArchived ? '' : 'WHERE archived_at IS NULL';
  const rows = await db.all<CategoryRow>(
    `SELECT id, name, icon, color, sort_order, archived_at FROM categories ${where}
     ORDER BY sort_order, created_at`,
  );
  return rows.map(toCategory);
}

/** Hidden categories leave pickers and the character radar; their sessions and quests stay. */
export async function hideCategory(db: SqlDb, id: string, now: number): Promise<void> {
  await db.run('UPDATE categories SET archived_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
}

export async function showCategory(db: SqlDb, id: string, now: number): Promise<void> {
  await db.run('UPDATE categories SET archived_at = NULL, updated_at = ? WHERE id = ?', [now, id]);
}

export async function reorderCategories(
  db: SqlDb,
  orderedIds: readonly string[],
  now: number,
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const [index, id] of orderedIds.entries()) {
      await tx.run('UPDATE categories SET sort_order = ?, updated_at = ? WHERE id = ?', [index, now, id]);
    }
  });
}
