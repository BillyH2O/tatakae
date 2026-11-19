import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { PRODUCT } from '../../config/product';

export interface AvatarThumbnail {
  /** Short content hash: the server URL carries it, so a new photo is never served from a stale cache. */
  version: string;
  jpegBase64: string;
}

/** The profile photo shrunk to a small square JPEG for the leaderboard, or null when there is none. */
export async function avatarThumbnail(uri: string | null): Promise<AvatarThumbnail | null> {
  if (!uri) return null;
  try {
    const { avatarPx, avatarJpegQuality } = PRODUCT.leaderboard;
    const image = await ImageManipulator.manipulate(uri).resize({ width: avatarPx, height: avatarPx }).renderAsync();
    const saved = await image.saveAsync({ base64: true, compress: avatarJpegQuality, format: SaveFormat.JPEG });
    if (!saved.base64) return null;
    const jpegBase64 = saved.base64.replace(/^data:image\/\w+;base64,/, '');
    const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, jpegBase64);
    return { version: digest.slice(0, 16).toLowerCase(), jpegBase64 };
  } catch (error) {
    // A photo that cannot be read (moved, deleted) falls back to the app logo.
    console.warn('Leaderboard avatar thumbnail failed', error);
    return null;
  }
}
