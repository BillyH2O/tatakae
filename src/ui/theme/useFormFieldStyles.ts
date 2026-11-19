import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { withAlpha } from './color';
import { useTheme } from './ThemeProvider';
import type { ThemeColors } from './tokens';
import { border, radius, space, touch, type } from './tokens';

function createFormFieldStyles(colors: ThemeColors) {
  return StyleSheet.create({
    label: { ...type.label, color: colors.textMuted, marginTop: space.xs },
    input: {
      ...type.body,
      color: colors.text,
      minHeight: touch.min,
      paddingHorizontal: space.md,
      borderWidth: border.thin,
      borderColor: colors.cellBorder,
      borderRadius: radius.md,
      backgroundColor: withAlpha(colors.nightRaised, 0.6),
    },
    inputFlex: { flex: 1 },
    error: { ...type.caption, color: colors.danger },
  });
}

/** Text fields for quests, categories, and similar forms — uses the active theme palette. */
export function useFormFieldStyles() {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      placeholderColor: colors.textFaint,
      ...createFormFieldStyles(colors),
    }),
    [colors],
  );
}
