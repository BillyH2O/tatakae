import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image } from 'react-native';

import type { CropRect, Size } from '../domain/imageCrop';

/** Pixel size of a picked image, when the picker did not report it. */
export async function readImageSize(uri: string): Promise<Size> {
  return Image.getSize(uri);
}

/** Cuts `rect` out of the image, scales it down to `maxWidth` at most, and saves a JPEG in the cache. */
export async function cropImageFile(uri: string, rect: CropRect, maxWidth: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri).crop(rect);
  if (rect.width > maxWidth) context.resize({ width: maxWidth });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  return result.uri;
}
