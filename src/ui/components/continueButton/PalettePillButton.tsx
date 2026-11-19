import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { withAlpha } from '../../theme/color';
import {
  continueButton,
  continueButtonStyles,
  layoutPillByHeight,
  palettePillColors,
  palettePillHeight,
  type PillFill,
} from '../../theme/continueButton';
import { useTheme } from '../../theme/ThemeProvider';
import { ButtonBackground } from './ButtonBackground';
import type { ContinueAction } from './ContinuePressController';
import { useContinuePress } from './useContinuePress';

interface Props {
  label: string;
  onPress: ContinueAction;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** Color of the rim, halo, and edges: the palette's `secondary` (default) or `primary`. */
  accent?: 'secondary' | 'primary';
  large?: boolean;
  /** Inside of the pill; `night` blends into the page, `tint` and `solid` stand out from it. */
  fill?: PillFill;
}

/**
 * Copy of `ContinueButton` sized as a primary button: no plus icon, a fixed pill height instead of
 * the 5:1 aspect, and every color taken from the active theme palette.
 */
export function PalettePillButton({
  label,
  onPress,
  disabled = false,
  accessibilityLabel,
  accent = 'secondary',
  large = false,
  fill = 'night',
}: Props) {
  const { palette, colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const { pending, press, inactive } = useContinuePress(onPress, disabled);
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState(false);
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(1));
  const nativeDriver = Platform.OS !== 'web';
  const pillHeight = large ? palettePillHeight.large : palettePillHeight.default;
  const layout = width > 0 ? layoutPillByHeight(width, pillHeight) : null;
  const accentColor = accent === 'primary' ? palette.primaryBright : palette.secondary;
  const paint = palettePillColors(palette, colors, accentColor, fill);

  useEffect(() => {
    opacity.setValue(disabled ? continueButton.state.disabledOpacity : 1);
  }, [disabled, opacity]);

  const animate = (pressed: boolean) => {
    const toScale = pressed ? continueButton.motion.pressScale : 1;
    const toOpacity = pressed
      ? continueButton.motion.pressOpacity
      : disabled
        ? continueButton.state.disabledOpacity
        : 1;
    const duration = pressed ? continueButton.motion.pressInMs : continueButton.motion.pressOutMs;
    if (reducedMotion) {
      scale.setValue(toScale);
      opacity.setValue(toOpacity);
      return;
    }
    Animated.parallel([
      Animated.timing(scale, { toValue: toScale, duration, useNativeDriver: nativeDriver }),
      Animated.timing(opacity, { toValue: toOpacity, duration, useNativeDriver: nativeDriver }),
    ]).start();
  };

  const styles = layout ? continueButtonStyles(layout, focused) : null;
  return (
    <View
      style={[frame.box, { height: pillHeight * (1 + 2 * continueButton.shape.glowSpread) }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {layout && styles ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity, transform: [{ scale }] }]}>
          <Pressable
            style={styles.fill}
            onPress={() => void press()}
            onPressIn={() => animate(true)}
            onPressOut={() => animate(false)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            disabled={inactive}
            hitSlop={continueButton.hitSlop}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? label}
            aria-disabled={inactive} aria-busy={pending}
          >
            <View
              pointerEvents="none"
              style={[
                styles.shadow,
                {
                  backgroundColor: paint.color.core,
                  boxShadow: `0 0 ${focused ? 18 : 14}px 1px ${withAlpha(accentColor, focused ? 0.8 : 0.6)}`,
                },
              ]}
            />
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <ButtonBackground layout={layout} focused={focused} colors={paint.color} hotspot={paint.hotspot} />
            </View>
            <View
              pointerEvents="none"
              style={styles.row}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              <Text
                style={[styles.label, { color: paint.ink, textShadowColor: paint.labelShadow }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={continueButton.label.minFontScale}
                maxFontSizeMultiplier={continueButton.label.maxFontScale}
              >
                {label}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const frame = StyleSheet.create({
  box: { width: '100%', alignSelf: 'center' },
});
