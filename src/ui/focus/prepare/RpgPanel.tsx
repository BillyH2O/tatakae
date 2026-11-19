import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { pomodoroTheme, usePomodoroTheme } from '../../theme/pomodoroTheme';

interface Props {
  children: ReactNode;
  selected?: boolean;
  /** Summary row that opens a sheet; muted outline, not the bright selected chrome. */
  nav?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Dark beveled panel with a silver-blue outline. */
export function RpgPanel({ children, selected, nav, onPress, style, accessibilityLabel }: Props) {
  const { colors, glow, border } = usePomodoroTheme();
  const active = Boolean(selected && !nav);
  const frame = [
    styles.frame,
    {
      backgroundColor: active ? colors.navySelected : colors.navySurface,
      borderColor: active ? colors.electricBlue : colors.border,
      borderWidth: active ? border.selected : border.hairline,
      boxShadow: active ? glow.selected : undefined,
    },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [frame, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={frame}>{children}</View>;
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: pomodoroTheme.radius.bevel,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.88 },
});
