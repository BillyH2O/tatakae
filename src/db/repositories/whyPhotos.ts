import type { WhyPhoto } from '../../domain/types';
import type { SqlDb } from '../SqlDb';

export async function listWhyPhotos(db: SqlDb): Promise<WhyPhoto[]> {
  const rows = await db.all<{ id: string; uri: string; sort_order: number; created_at: number }>(
    'SELECT id, uri, sort_order, created_at FROM why_photos ORDER BY sort_order, created_at',
  );
  return rows.map((row) => ({ id: row.id, uri: row.uri, sortOrder: row.sort_order, createdAt: row.created_at }));
}

export async function insertWhyPhoto(db: SqlDb, photo: WhyPhoto): Promise<void> {
  await db.run('INSERT INTO why_photos (id, uri, sort_order, created_at) VALUES (?, ?, ?, ?)', [
    photo.id,
    photo.uri,
    photo.sortOrder,
    photo.createdAt,
  ]);
}

export async function deleteWhyPhoto(db: SqlDb, id: string): Promise<void> {
  await db.run('DELETE FROM why_photos WHERE id = ?', [id]);
}

export async function setWhyPhotoOrder(db: SqlDb, id: string, sortOrder: number): Promise<void> {
  await db.run('UPDATE why_photos SET sort_order = ? WHERE id = ?', [sortOrder, id]);
}
