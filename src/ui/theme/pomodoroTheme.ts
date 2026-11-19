import { useMemo } from 'react';

import { withAlpha } from './color';
import { useTheme } from './ThemeProvider';
import { colors, type ThemeColors } from './tokens';

const POMODORO_SPACE = {
  screenX: 16,
  sectionGap: 18,
  rowGap: 10,
} as const;

const POMODORO_RADIUS = {
  bevel: 4,
} as const;

const POMODORO_BORDER = {
  hairline: 1,
  selected: 1.5,
} as const;

/** RPG session-setup visuals (Prepare screen). Not product rules. */
export function buildPomodoroTheme(themeColors: ThemeColors) {
  return {
    colors: {
      navy: themeColors.bg,
      navySurface: themeColors.night,
      navySelected: themeColors.selected,
      electricBlue: themeColors.borderStrong,
      figure: themeColors.figure,
      paleCyan: themeColors.textMuted,
      white: themeColors.text,
      mutedText: themeColors.textMuted,
      border: themeColors.border,
      detail: themeColors.detail,
      trackOff: themeColors.border,
    },
    glow: {
      selected: `0 0 6px ${withAlpha(themeColors.borderStrong, 0.22)}`,
      selectedStrong: `0 0 10px ${withAlpha(themeColors.action, 0.4)}`,
    },
    space: POMODORO_SPACE,
    radius: POMODORO_RADIUS,
    border: POMODORO_BORDER,
  };
}

export type PomodoroTheme = ReturnType<typeof buildPomodoroTheme>;

/** Follows the active app theme (Profile → Theme). */
export function usePomodoroTheme(): PomodoroTheme {
  const { colors: themeColors } = useTheme();
  return useMemo(() => buildPomodoroTheme(themeColors), [themeColors]);
}

/** Default at import time; prefer `usePomodoroTheme()` in components. */
export const pomodoroTheme = buildPomodoroTheme(colors);
