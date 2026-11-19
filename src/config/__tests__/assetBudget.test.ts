/** @jest-environment node */
import { readdirSync, readFileSync, statSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';

/**
 * Weight of what ships inside the app. Every `require`d asset ends up in the store download, so a
 * new 3 MB PNG must fail here rather than slip in. Measured November 2026: images 22 MB, all media
 * 49 MB (audio 18 MB, launcher video 10 MB).
 */
const MAX_IMAGE_BYTES = 600_000;
const MAX_IMAGES_TOTAL_BYTES = 30_000_000;
const MAX_MEDIA_TOTAL_BYTES = 55_000_000;

const SRC = resolve(__dirname, '../..');
const ROOT = resolve(SRC, '..');
const REQUIRE = /require\((['"])([^'"]+\.(png|jpe?g|webp|gif|avif|mp4|mov|mp3|m4a|wav))\1\)/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const assets = new Map<string, { bytes: number; ext: string }>();
for (const file of sourceFiles(SRC)) {
  for (const match of readFileSync(file, 'utf8').matchAll(REQUIRE)) {
    const path = resolve(dirname(file), match[2]!);
    assets.set(relative(ROOT, path), { bytes: statSync(path).size, ext: match[3]!.toLowerCase() });
  }
}
const images = [...assets].filter(([, a]) => ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'].includes(a.ext));
const sum = (list: [string, { bytes: number }][]) => list.reduce((total, [, a]) => total + a.bytes, 0);

describe('bundled asset budget', () => {
  it('finds the assets the app requires', () => {
    expect(images.length).toBeGreaterThan(50);
  });

  it('ships images as WebP (2-3x lighter than PNG/JPG for the same pixels)', () => {
    expect(images.filter(([, a]) => a.ext !== 'webp').map(([path]) => path)).toEqual([]);
  });

  it(`keeps every image under ${MAX_IMAGE_BYTES / 1000} KB`, () => {
    expect(images.filter(([, a]) => a.bytes > MAX_IMAGE_BYTES).map(([path, a]) => `${path} ${a.bytes}`)).toEqual([]);
  });

  it('keeps the images and all media within budget', () => {
    expect(sum(images)).toBeLessThan(MAX_IMAGES_TOTAL_BYTES);
    expect(sum([...assets])).toBeLessThan(MAX_MEDIA_TOTAL_BYTES);
  });
});
