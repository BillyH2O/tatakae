import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space, touch, type } from '../theme/tokens';
import { FrostBlur, frostTint } from './Frost';

export type ChipIcon = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: ChipIcon;
  /** `compact`: shorter chips (category manage, dense rows). */
  size?: 'default' | 'compact';
  /** Icon-only control; `label` is still used for accessibility when set. */
  iconOnly?: boolean;
  accessibilityLabel?: string;
  /** `radio` inside an exclusive group (`FilterChips`); `button` for a lone on/off chip. */
  role?: 'button' | 'radio';
  /** Frosted glass: same colours at partial opacity over a blur of what sits behind. */
  frost?: boolean;
}

/** Exclusive filter / choice chip (selection = blue outline). For mode switches use `SegmentedControl`. */
export function Chip({
  label,
  selected,
  onPress,
  icon,
  size = 'default',
  iconOnly = false,
  accessibilityLabel,
  role = 'button',
  frost = false,
}: Props) {
  const { colors: theme, palette } = useTheme();
  const compact = size === 'compact';
  const a11yLabel = accessibilityLabel ?? label;
  const iconSize = compact ? 18 : 20;
  return (
    <Pressable
      onPress={() => {
        playUiEffect('filterSmall');
        onPress();
      }}
      // Compact and icon-only chips are 34 px tall: widen the hit area to the 44 px minimum.
      hitSlop={compact || iconOnly ? (touch.min - 34) / 2 : undefined}
      style={({ pressed }) => [
        styles.chip,
        compact && styles.chipCompact,
        iconOnly && styles.chipIconOnly,
        {
          borderColor: frost ? withAlpha(palette.secondary, 0.22) : theme.border,
          backgroundColor: frost ? frostTint(palette.bg, pressed) : theme.night,
        },
        frost && styles.frost,
        selected && {
          backgroundColor: frost ? frostTint(theme.selected, pressed) : theme.selected,
          borderColor: theme.borderStrong,
          boxShadow: `0 0 12px ${withAlpha(theme.borderStrong, 0.45)}`,
        },
        pressed && styles.pressed,
      ]}
      accessibilityRole={role}
      aria-checked={role === 'radio' ? selected : undefined}
      aria-selected={role === 'button' ? selected : undefined}
      accessibilityLabel={a11yLabel}
    >
      {frost ? <FrostBlur /> : null}
      {iconOnly && icon ? (
        <MaterialCommunityIcons name={icon} size={iconSize} color={selected ? theme.text : theme.textMuted} />
      ) : (
        <View style={styles.content}>
          {icon ? (
            <MaterialCommunityIcons name={icon} size={iconSize} color={selected ? theme.text : theme.textMuted} />
          ) : null}
          {!iconOnly ? (
            <Text
              style={[
                styles.label,
                compact && styles.labelCompact,
                { color: selected ? theme.text : theme.textMuted },
                selected && styles.labelSelected,
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.md,
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: border.thin,
  },
  chipCompact: {
    minHeight: 34,
    paddingHorizontal: space.sm,
  },
  chipIconOnly: {
    width: 34,
    height: 34,
    minHeight: 34,
    paddingHorizontal: 0,
    alignItems: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    // Centred when the chip is wider than its label (a chip stretched across a row).
    justifyContent: 'center',
    gap: space.xs,
  },
  label: { ...type.body },
  labelCompact: { fontSize: 13, lineHeight: 16 },
  labelSelected: { fontWeight: '600' },
  frost: { overflow: 'hidden' },
  pressed: { transform: [{ scale: 0.96 }] },
});
