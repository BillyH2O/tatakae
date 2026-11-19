import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BlurView } from 'expo-blur';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import type { EffectId } from '../audio/effectPalette';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border } from '../theme/tokens';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const SIZE = { default: 44, large: 58 } as const;

/**
 * Circular icon control. `solid` matches an unselected filter chip; `glass` is a tinted,
 * see-through disc for buttons floating over the wallpaper (Focus). `frost` is the Home
 * quest card's frosted glass: blurred backdrop steeped in the realm's background colour.
 */
export function RoundIconButton({
  icon,
  label,
  onPress,
  size = 'default',
  disabled,
  effect = 'button',
  tone = 'solid',
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  size?: keyof typeof SIZE;
  disabled?: boolean;
  /** Press sound; `null` when `onPress` already plays its own. */
  effect?: EffectId | null;
  tone?: 'solid' | 'glass' | 'frost';
}) {
  const { colors, palette } = useTheme();
  const px = SIZE[size];
  const glass = tone === 'glass';
  const frost = tone === 'frost';
  return (
    <Pressable
      onPress={() => {
        if (effect) playUiEffect(effect);
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={Boolean(disabled)}
      style={({ pressed }) => [
        styles.base,
        {
          width: px,
          height: px,
          borderRadius: px / 2,
          borderColor: frost
            ? withAlpha(palette.secondary, pressed ? 0.5 : 0.22)
            : glass
              ? withAlpha(palette.secondary, pressed ? 1 : 0.85)
              : pressed
                ? colors.borderStrong
                : colors.border,
          backgroundColor: frost
            ? withAlpha(palette.bg, pressed ? 0.75 : 0.6)
            : glass
              ? withAlpha(colors.night, pressed ? 0.92 : 0.8)
              : colors.night,
        },
        frost && styles.frost,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {frost ? <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" /> : null}
      <MaterialCommunityIcons
        name={icon}
        size={size === 'large' ? 28 : 22}
        color={disabled ? colors.textMuted : glass ? palette.secondary : colors.text}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: border.thin,
  },
  frost: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  pressed: { transform: [{ scale: 0.94 }] },
  disabled: { opacity: 0.45 },
});
