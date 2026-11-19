import * as FileSystem from 'expo-file-system/legacy';

import { isThemeId, type Palette, type ThemeId } from './palettes';

/** Palette fields the admin editor can change, in the order they are listed. */
export const PALETTE_KEYS = [
  'primary',
  'primaryBright',
  'primaryPressed',
  'secondary',
  'detail',
  'figure',
  'crystal',
  'bg',
  'night',
  'nightRaised',
  'selected',
  'abyss',
  'border',
  'text',
  'textMuted',
  'textFaint',
  'danger',
] as const satisfies readonly Exclude<keyof Palette, 'id'>[];
export type PaletteKey = (typeof PALETTE_KEYS)[number];

/** Admin edits per theme. Only the changed fields are kept. */
export type PaletteOverrides = Partial<Record<ThemeId, Partial<Record<PaletteKey, string>>>>;

export interface AdminPaletteState {
  /** Off: every theme shows its shipped palette; the edits are kept for later. */
  enabled: boolean;
  overrides: PaletteOverrides;
}

export const EMPTY_ADMIN_PALETTE: AdminPaletteState = { enabled: false, overrides: {} };

const HEX = /^#[0-9a-f]{6}$/i;

/** `#RRGGBB` only, so a half-typed value never reaches the interface. */
export function isHexColor(value: string): boolean {
  return HEX.test(value);
}

/** The shipped palette with the admin edits for its theme on top, when the admin layer is on. */
export function applyAdminPalette(base: Palette, admin: AdminPaletteState): Palette {
  if (!admin.enabled) return base;
  const edits = admin.overrides[base.id];
  return edits ? { ...base, ...edits } : base;
}

/** The palette as a `palettes.ts` entry, to paste once a look is settled. */
export function paletteCode(palette: Palette): string {
  const lines = PALETTE_KEYS.filter((key) => palette[key] !== undefined).map(
    (key) => `    ${key}: '${palette[key]}',`,
  );
  return [`  ${palette.id}: {`, `    id: '${palette.id}',`, ...lines, '  },'].join('\n');
}

/** Keeps only known themes, known fields and valid colors from a saved file. */
export function parseAdminPalette(raw: string): AdminPaletteState {
  try {
    const data = JSON.parse(raw) as { enabled?: unknown; overrides?: unknown };
    const overrides: PaletteOverrides = {};
    if (data.overrides && typeof data.overrides === 'object') {
      for (const [id, edits] of Object.entries(data.overrides as Record<string, unknown>)) {
        if (!isThemeId(id) || !edits || typeof edits !== 'object') continue;
        const clean: Partial<Record<PaletteKey, string>> = {};
        for (const key of PALETTE_KEYS) {
          const value = (edits as Record<string, unknown>)[key];
          if (typeof value === 'string' && isHexColor(value)) clean[key] = value;
        }
        if (Object.keys(clean).length > 0) overrides[id] = clean;
      }
    }
    return { enabled: data.enabled === true, overrides };
  } catch {
    return EMPTY_ADMIN_PALETTE;
  }
}

const FILE = 'theme-admin.json';

function fileUri(): string | null {
  const base = FileSystem.documentDirectory;
  return base ? `${base}${FILE}` : null;
}

export async function readAdminPalette(): Promise<AdminPaletteState> {
  const uri = fileUri();
  if (!uri) return EMPTY_ADMIN_PALETTE;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return EMPTY_ADMIN_PALETTE;
    return parseAdminPalette(await FileSystem.readAsStringAsync(uri));
  } catch {
    return EMPTY_ADMIN_PALETTE;
  }
}

export async function writeAdminPalette(state: AdminPaletteState): Promise<void> {
  const uri = fileUri();
  if (!uri) return;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(state));
}
