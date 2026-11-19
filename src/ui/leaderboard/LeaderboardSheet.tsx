import { useEffect, useRef, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, panelFromTheme, radius, space } from '../theme/tokens';

/** Bottom sheet over a dimmed board: tap outside or the system back to close. */
export function LeaderboardSheet({
  visible,
  onClose,
  accent,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** Edge colour of the sheet (a podium metal or the theme accent). */
  accent?: string;
  children: ReactNode;
}) {
  const { colors, palette } = useTheme();
  const insets = useSafeAreaInsets();
  const wasVisible = useRef(false);
  const edge = accent ?? palette.secondary;

  useEffect(() => {
    if (visible && !wasVisible.current) playUiEffect('popup');
    wasVisible.current = visible;
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: withAlpha(colors.bg, 0.66) }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={en.common.cancel} />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: panelFromTheme(colors, 0.98),
              borderColor: withAlpha(edge, 0.55),
              boxShadow: `0 -8px 40px ${withAlpha(edge, 0.22)}`,
              paddingBottom: Math.max(insets.bottom, space.lg),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: withAlpha(colors.text, 0.25) }]} />
          <ScrollView contentContainerStyle={styles.content} bounces={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '88%',
    borderTopLeftRadius: radius.lg + 6,
    borderTopRightRadius: radius.lg + 6,
    borderWidth: border.thin,
    borderBottomWidth: 0,
    paddingTop: space.sm,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: space.sm },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
});
