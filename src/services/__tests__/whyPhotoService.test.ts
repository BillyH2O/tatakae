/** @jest-environment node */
import { PRODUCT } from '../../config/product';
import { listWhyPhotos } from '../../db/repositories';
import { createMigratedDb, T0 } from '../../test/factories';
import type { Clock } from '../clock';
import { dataEvents } from '../dataEvents';
import { addWhyPhotos, makeWhyPhotoCover, removeWhyPhoto } from '../whyPhotoService';

const clock: Clock = { now: () => T0 };

function ids() {
  let n = 0;
  return () => `id-${++n}`;
}

const copy = async (uri: string) => `stored/${uri}`;

describe('why photos', () => {
  it('appends copied photos in order and emits why', async () => {
    const db = await createMigratedDb();
    const newId = ids();
    const topics: string[] = [];
    const stop = dataEvents.subscribe((emitted) => topics.push(...emitted));
    try {
      expect(await addWhyPhotos(db, clock, newId, ['a.jpg', 'b.jpg'], copy)).toBe(2);
      await addWhyPhotos(db, clock, newId, ['c.jpg'], async (uri) => `more/${uri}`);
      expect((await listWhyPhotos(db)).map((photo) => [photo.uri, photo.sortOrder])).toEqual([
        ['stored/a.jpg', 0],
        ['stored/b.jpg', 1],
        ['more/c.jpg', 2],
      ]);
      expect(topics).toEqual(['why', 'why']);
    } finally {
      stop();
    }
  });

  it('drops picks beyond the limit', async () => {
    const db = await createMigratedDb();
    const newId = ids();
    const many = Array.from({ length: PRODUCT.profile.maxWhyPhotos + 3 }, (_, i) => `${i}.jpg`);
    expect(await addWhyPhotos(db, clock, newId, many, copy)).toBe(PRODUCT.profile.maxWhyPhotos);
    expect(await addWhyPhotos(db, clock, newId, ['late.jpg'], copy)).toBe(0);
    expect(await listWhyPhotos(db)).toHaveLength(PRODUCT.profile.maxWhyPhotos);
  });

  it('moves a photo to the cover and removes another with its file', async () => {
    const db = await createMigratedDb();
    await addWhyPhotos(db, clock, ids(), ['a.jpg', 'b.jpg', 'c.jpg'], copy);
    const [a, b, c] = await listWhyPhotos(db);
    await makeWhyPhotoCover(db, c!.id);
    expect((await listWhyPhotos(db)).map((photo) => photo.id)).toEqual([c!.id, a!.id, b!.id]);

    const removed: string[] = [];
    await removeWhyPhoto(db, a!.id, async (uri) => {
      removed.push(uri);
    });
    expect((await listWhyPhotos(db)).map((photo) => photo.id)).toEqual([c!.id, b!.id]);
    expect(removed).toEqual(['stored/a.jpg']);
  });
});
