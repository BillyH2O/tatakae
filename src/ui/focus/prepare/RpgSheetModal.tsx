import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { en } from '../../../i18n/en';
import { playUiEffect } from '../../audio/playUiEffect';
import { withAlpha } from '../../theme/color';
import { usePomodoroTheme } from '../../theme/pomodoroTheme';
import { rpgFont, space } from '../../theme/tokens';

interface Props {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Bottom sheet–style picker over the prepare screen. */
export function RpgSheetModal({ visible, title, onClose, children }: Props) {
  const pomodoro = usePomodoroTheme();
  const wasVisible = useRef(false);

  useEffect(() => {
    if (visible && !wasVisible.current) playUiEffect('popup');
    wasVisible.current = visible;
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: withAlpha(pomodoro.colors.navy, 0.65) }]}
          onPress={onClose}
          accessibilityLabel={en.common.cancel}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: pomodoro.colors.navySurface,
              borderColor: pomodoro.colors.border,
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.handleRow}>
            <Text
              style={[styles.title, { color: pomodoro.colors.white }]}
              accessibilityRole="header"
            >
              {title}
            </Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={en.common.cancel}>
              <MaterialCommunityIcons name="close" size={22} color={pomodoro.colors.white} />
            </Pressable>
          </View>
          <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: {
    maxHeight: '70%',
    borderTopWidth: 1,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingBottom: space.lg,
  },
  handleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  title: { fontSize: 17, fontWeight: '700', fontFamily: rpgFont.display },
  scroll: { paddingHorizontal: space.md },
});
