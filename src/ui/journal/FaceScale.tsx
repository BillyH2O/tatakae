import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { playCheckHaptic } from '../../services/feedback';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space, type } from '../theme/tokens';

const TILE = 52;
const FACE = 34;

export interface FaceOption<K extends string | number> {
  key: K;
  label: string;
  /** Colour of this step when chosen (worst red → best green). */
  color: string;
  renderFace: (color: string, size: number) => ReactNode;
}

interface Props<K extends string | number> {
  options: readonly FaceOption<K>[];
  value: K | null;
  onChange: (key: K | null) => void;
  /** Shows the choice without letting it change (validated day). */
  readOnly?: boolean;
  optionA11y: (label: string) => string;
}

/** Row of five faces. The chosen one grows in a tile tinted with its own colour, its name under it; a second tap clears it. */
export function FaceScale<K extends string | number>({ options, value, onChange, readOnly, optionA11y }: Props<K>) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((option) => (
        <Face
          key={option.key}
          option={option}
          selected={value === option.key}
          readOnly={readOnly}
          a11y={optionA11y(option.label)}
          onPress={() => {
            playCheckHaptic();
            playUiEffect('filterSmall');
            onChange(value === option.key ? null : option.key);
          }}
        />
      ))}
    </View>
  );
}

function Face<K extends string | number>({
  option,
  selected,
  readOnly,
  a11y,
  onPress,
}: {
  option: FaceOption<K>;
  selected: boolean;
  readOnly?: boolean;
  a11y: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tint = option.color;
  const [scale] = useState(() => new Animated.Value(selected ? 1.08 : 1));

  useEffect(() => {
    Animated.spring(scale, {
      toValue: selected ? 1.08 : 1,
      friction: 5,
      tension: 180,
      useNativeDriver: true,
    }).start();
  }, [scale, selected]);

  return (
    <Pressable
      onPress={onPress}
      disabled={readOnly}
      hitSlop={4}
      style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
      accessibilityRole="radio"
      accessibilityLabel={a11y}
      aria-checked={selected}
    >
      <Animated.View
        style={[
          styles.tile,
          { transform: [{ scale }] },
          selected && {
            borderColor: tint,
            backgroundColor: withAlpha(tint, 0.16),
            boxShadow: `0 0 12px ${withAlpha(tint, 0.5)}`,
          },
        ]}
      >
        {option.renderFace(selected ? tint : withAlpha(colors.textMuted, readOnly ? 0.35 : 0.85), FACE)}
      </Animated.View>
      <Text style={[styles.label, { color: selected ? tint : 'transparent' }]} numberOfLines={1}>
        {option.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.xs },
  cell: { flex: 1, alignItems: 'center', gap: space.xs },
  pressed: { opacity: 0.8 },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.md + 2,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { ...type.caption, fontFamily: rpgFont.hud },
});
