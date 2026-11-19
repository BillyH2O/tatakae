import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  applyAdminPalette,
  EMPTY_ADMIN_PALETTE,
  readAdminPalette,
  writeAdminPalette,
  type AdminPaletteState,
  type PaletteKey,
} from './adminPalette';
import { DEFAULT_THEME_ID, PALETTES, type Palette, type ThemeId } from './palettes';
import { readSavedTheme, writeSavedTheme } from './themePreference';
import { buildColors } from './tokens';

/** Playground palette editor: edits on top of the shipped palettes, per theme. */
export interface AdminPaletteControls {
  state: AdminPaletteState;
  setEnabled: (enabled: boolean) => void;
  /** Sets one field of a theme; null puts the shipped color back. */
  setColor: (themeId: ThemeId, key: PaletteKey, value: string | null) => void;
  resetTheme: (themeId: ThemeId) => void;
}

interface ThemeValue {
  /** One theme paints everything: UI colors, header art and wallpapers. */
  themeId: ThemeId;
  palette: Palette;
  colors: ReturnType<typeof buildColors>;
  setThemeId: (id: ThemeId) => void;
  admin: AdminPaletteControls;
}

const noAdmin: AdminPaletteControls = {
  state: EMPTY_ADMIN_PALETTE,
  setEnabled: () => undefined,
  setColor: () => undefined,
  resetTheme: () => undefined,
};

function themeValue(
  themeId: ThemeId,
  setThemeId: (id: ThemeId) => void,
  admin: AdminPaletteControls = noAdmin,
): ThemeValue {
  const palette = applyAdminPalette(PALETTES[themeId], admin.state);
  return { themeId, palette, colors: buildColors(palette), setThemeId, admin };
}

const ThemeContext = createContext<ThemeValue>(themeValue(DEFAULT_THEME_ID, () => undefined));

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(DEFAULT_THEME_ID);
  const [adminState, setAdminState] = useState<AdminPaletteState>(EMPTY_ADMIN_PALETTE);
  /** Set once the saved edits are read, so the empty start state never overwrites the file. */
  const [adminLoaded, setAdminLoaded] = useState(false);

  useEffect(() => {
    void readSavedTheme().then(setThemeIdState);
    void readAdminPalette().then((saved) => {
      setAdminState(saved);
      setAdminLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (adminLoaded) void writeAdminPalette(adminState);
  }, [adminLoaded, adminState]);

  const admin = useMemo<AdminPaletteControls>(() => {
    // Functional updates, so two changes in one tap (an edit, then turning the layer on) both land.
    const save = (update: (prev: AdminPaletteState) => AdminPaletteState) => setAdminState(update);
    return {
      state: adminState,
      setEnabled: (enabled) => save((prev) => ({ ...prev, enabled })),
      setColor: (id, key, value) =>
        save((prev) => {
          const edits = { ...prev.overrides[id] };
          if (value === null) delete edits[key];
          else edits[key] = value;
          return { ...prev, overrides: { ...prev.overrides, [id]: edits } };
        }),
      resetTheme: (id) =>
        save((prev) => {
          const overrides = { ...prev.overrides };
          delete overrides[id];
          return { ...prev, overrides };
        }),
    };
  }, [adminState]);

  const value = useMemo<ThemeValue>(
    () =>
      themeValue(
        themeId,
        (id) => {
          setThemeIdState(id);
          void writeSavedTheme(id);
        },
        admin,
      ),
    [themeId, admin],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Paints `children` with the given theme (and the admin edits in use) without saving anything. */
export function ThemePreview({ themeId, children }: { themeId: ThemeId; children: ReactNode }) {
  const { admin } = useContext(ThemeContext);
  const value = useMemo<ThemeValue>(
    () => themeValue(themeId, () => undefined, { ...noAdmin, state: admin.state }),
    [themeId, admin.state],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}
