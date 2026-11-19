import * as FileSystem from 'expo-file-system/legacy';

import { PRODUCT } from '../config/product';
import { deleteWhyPhoto, insertWhyPhoto, listWhyPhotos, setWhyPhotoOrder } from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';
import type { IdGenerator } from './ids';

export type WhyPhotoCopier = (sourceUri: string) => Promise<string>;
export type WhyPhotoRemover = (uri: string) => Promise<void>;

/** Copies a picked image into app storage so temporary picker URIs never break the gallery. */
export async function copyWhyPhotoToDocuments(sourceUri: string, newId: IdGenerator): Promise<string> {
  const base = FileSystem.documentDirectory;
  if (!base) return sourceUri;
  const dir = `${base}why/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const dest = `${dir}${newId()}.jpg`;
  await FileSystem.copyAsync({ from: sourceUri, to: dest });
  return dest;
}

async function removeWhyPhotoFile(uri: string): Promise<void> {
  const base = FileSystem.documentDirectory;
  if (!base || !uri.startsWith(base)) return;
  await FileSystem.deleteAsync(uri, { idempotent: true });
}

/** Appends photos after the existing ones. Extra picks beyond the limit are dropped. Returns how many were added. */
export async function addWhyPhotos(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  sourceUris: readonly string[],
  copy: WhyPhotoCopier = (uri) => copyWhyPhotoToDocuments(uri, newId),
): Promise<number> {
  const existing = await listWhyPhotos(db);
  const room = Math.max(0, PRODUCT.profile.maxWhyPhotos - existing.length);
  const picked = sourceUris.slice(0, room);
  if (picked.length === 0) return 0;
  const uris = await Promise.all(picked.map((uri) => copy(uri)));
  const start = existing.reduce((max, photo) => Math.max(max, photo.sortOrder + 1), 0);
  const now = clock.now();
  await db.transaction(async (tx) => {
    for (const [index, uri] of uris.entries()) {
      await insertWhyPhoto(tx, { id: newId(), uri, sortOrder: start + index, createdAt: now });
    }
  });
  dataEvents.emit('why');
  return uris.length;
}

/** Deletes the photo and, best effort, its stored file. */
export async function removeWhyPhoto(
  db: SqlDb,
  id: string,
  remove: WhyPhotoRemover = removeWhyPhotoFile,
): Promise<void> {
  const photo = (await listWhyPhotos(db)).find((item) => item.id === id);
  if (!photo) return;
  await db.transaction(async (tx) => {
    await deleteWhyPhoto(tx, id);
  });
  await remove(photo.uri).catch(() => undefined);
  dataEvents.emit('why');
}

/** Moves the photo first; the others keep their relative order. */
export async function makeWhyPhotoCover(db: SqlDb, id: string): Promise<void> {
  const photos = await listWhyPhotos(db);
  const cover = photos.find((photo) => photo.id === id);
  if (!cover) return;
  const ordered = [cover, ...photos.filter((photo) => photo.id !== id)];
  await db.transaction(async (tx) => {
    for (const [index, photo] of ordered.entries()) await setWhyPhotoOrder(tx, photo.id, index);
  });
  dataEvents.emit('why');
}
