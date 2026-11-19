import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import type { ThemeColors } from '../theme/tokens';
import { space, type } from '../theme/tokens';

function createSettingsStyles(colors: ThemeColors) {
  return StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: space.md, paddingVertical: space.sm, paddingBottom: space.xl * 2 },
    contentShort: { paddingHorizontal: space.md, paddingVertical: space.sm },
    /** Pushed settings / feature sub-screens: title under the profile header, no wrapping card. */
    featurePage: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.lg },
    panel: { gap: space.lg },
    block: { padding: space.md, gap: space.sm },
    panelLoose: { gap: space.xl },
    panelTight: { gap: space.md },
    muted: { ...type.body, color: colors.textMuted },
    title: { ...type.title, color: colors.text },
    titleSpaced: { ...type.title, color: colors.text, marginBottom: space.sm },
    section: { ...type.h2, color: colors.secondary, marginTop: space.md },
    label: { ...type.label, color: colors.textMuted },
    labelStrong: { ...type.h2, fontWeight: '700', color: colors.text },
    body: { ...type.body, color: colors.text },
    note: { ...type.caption, color: colors.textFaint },
    noteWarn: { ...type.caption, color: colors.warning, marginBottom: space.xs },
    input: {
      ...type.body,
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      minHeight: 44,
    },
    saved: { ...type.caption, color: colors.score.good },
    error: { ...type.caption, color: colors.danger },
    success: { ...type.caption, color: colors.actionBright },
    warning: { ...type.caption, color: colors.danger },
    archivedName: { ...type.body, color: colors.textMuted, flex: 1 },
    nameInput: {
      ...type.body,
      color: colors.text,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: space.xs,
      minHeight: 40,
    },
    sectionGap: { gap: space.md },
    row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
    rowActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
    nameEdit: { flex: 1, minWidth: 120 },
  });
}

/** Text and field styles for settings sub-screens, tied to the active color theme. */
export function useSettingsScreenStyles() {
  const { colors } = useTheme();
  return useMemo(() => createSettingsStyles(colors), [colors]);
}
