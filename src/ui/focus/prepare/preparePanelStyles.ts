import { StyleSheet } from 'react-native';

import type { ThemeColors } from '../../theme/tokens';
import { rpgFont } from '../../theme/tokens';

/** Shared prepare-screen panel copy (Duration free-timer row is the reference). */
export const preparePanelStyles = StyleSheet.create({
  rowPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 6,
    height: 44,
  },
  rowTitle: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '600',
    fontFamily: rpgFont.hud,
  },
  rowSubtitle: {
    fontSize: 10.5,
    lineHeight: 13,
    fontFamily: rpgFont.hud,
  },
  tileLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    fontFamily: rpgFont.hud,
    textAlign: 'center',
  },
  sectionNote: {
    fontSize: 10.5,
    lineHeight: 13,
    fontFamily: rpgFont.hud,
    marginTop: -2,
    marginBottom: 6,
  },
});

/** Title / label on a panel or segment (selected = Duration preset active). */
export function prepareTitleColor(active: boolean, colors: ThemeColors): string {
  return active ? colors.text : colors.textMuted;
}

/** Leading icon on a panel row or tile. */
export function prepareIconColor(active: boolean, colors: ThemeColors): string {
  return active ? colors.figure : colors.textMuted;
}

/** Trailing chevron on a row that opens a picker. */
export function prepareNavChevronColor(colors: ThemeColors): string {
  return colors.textMuted;
}

/** Trailing chevron on a selectable row (e.g. free timer when active). */
export function prepareChevronColor(active: boolean, colors: ThemeColors): string {
  return active ? colors.text : colors.textMuted;
}

/** Secondary line under a section label. */
export function prepareSubtitleColor(colors: ThemeColors): string {
  return colors.textMuted;
}
