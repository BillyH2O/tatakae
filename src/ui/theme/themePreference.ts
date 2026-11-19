import * as FileSystem from 'expo-file-system/legacy';

import { DEFAULT_THEME_ID, toThemeId, type ThemeId } from './palettes';

const THEME_FILE = 'theme.txt';
/**
 * Older versions saved colors and environment apart. The color file is read first: it held the
 * palette the user actually saw.
 */
const LEGACY_FILES = ['theme-color.txt', 'theme-environment.txt'] as const;

function fileUri(name: string): string | null {
  const base = FileSystem.documentDirectory;
  return base ? `${base}${name}` : null;
}

async function readThemeFile(name: string): Promise<ThemeId | null> {
  const uri = fileUri(name);
  if (!uri) return null;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return null;
    return toThemeId((await FileSystem.readAsStringAsync(uri)).trim());
  } catch {
    return null;
  }
}

/** Last theme chosen in this run, so a read right after a change never sees the old file. */
let chosen: ThemeId | null = null;

/** One theme paints the whole app: colors, header art and wallpapers. */
export async function readSavedTheme(): Promise<ThemeId> {
  if (chosen) return chosen;
  for (const name of LEGACY_FILES) {
    const legacy = await readThemeFile(name);
    if (legacy) return legacy;
  }
  return (await readThemeFile(THEME_FILE)) ?? DEFAULT_THEME_ID;
}

export async function writeSavedTheme(id: ThemeId): Promise<void> {
  chosen = id;
  const uri = fileUri(THEME_FILE);
  if (!uri) return;
  await FileSystem.writeAsStringAsync(uri, id);
  await Promise.all(
    LEGACY_FILES.map(async (name) => {
      const legacy = fileUri(name);
      if (legacy) await FileSystem.deleteAsync(legacy, { idempotent: true });
    }),
  );
}
