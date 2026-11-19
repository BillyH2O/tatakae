import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { TatakaeSelectionView } from '../../../modules/tatakae-blocking';
import { useDb } from '../../hooks/useDb';
import { en } from '../../i18n/en';
import { saveSelectionCounts } from '../../services/blockerService';
import { systemClock } from '../../services/clock';
import { playUiEffect } from '../audio/playUiEffect';
import { useTheme } from '../theme/ThemeProvider';

/** True when the real app names and icons can be shown (iOS build with the blocking module). */
export const canShowSelectionTokens = TatakaeSelectionView !== null;

/**
 * The chosen apps, categories and websites with their real names and icons, drawn by iOS.
 * `list` gives each one a switch; `preview` shows a row of icons. Renders nothing elsewhere.
 */
export function SelectionTokens({
  selectionId,
  mode,
  revision = 0,
  align = 'center',
}: {
  selectionId: string;
  mode: 'list' | 'preview';
  revision?: number;
  align?: 'center' | 'leading';
}) {
  const db = useDb();
  const { colors, palette } = useTheme();
  const [height, setHeight] = useState(0);
  if (!TatakaeSelectionView) return null;
  return (
    <TatakaeSelectionView
      style={[styles.view, { height }]}
      selectionId={selectionId}
      mode={mode}
      revision={revision}
      align={align}
      textColor={colors.text}
      mutedColor={colors.textMuted}
      accentColor={palette.secondary}
      separatorColor={colors.cellBorder}
      labels={en.blocker.apps.groups}
      onContentHeight={(event) => setHeight(event.nativeEvent.height)}
      onSelectionChange={(event) => {
        // Fired by a tap on a row: the same click as the other command menus.
        playUiEffect('filterSmall');
        void saveSelectionCounts(db, systemClock, selectionId, event.nativeEvent);
      }}
    />
  );
}

const styles = StyleSheet.create({
  view: { alignSelf: 'stretch' },
});
