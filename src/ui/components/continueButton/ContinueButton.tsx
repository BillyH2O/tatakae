import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useReducedMotion } from '../../../hooks/useReducedMotion';
import {
  continueButton,
  continueButtonFrameStyle,
  continueButtonStyles,
  layoutContinueButton,
  type ContinueButtonLayout,
} from '../../theme/continueButton';
import { ButtonBackground } from './ButtonBackground';
import type { ContinueAction } from './ContinuePressController';
import { PlusIcon } from './PlusIcon';
import { useContinuePress } from './useContinuePress';

interface Props {
  label: string;
  onPress: ContinueAction;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/** Pill button. The label and plus are real content; the surface is drawn behind them. */
export function ContinueButton({ label, onPress, disabled = false, accessibilityLabel }: Props) {
  const reducedMotion = useReducedMotion();
  const { pending, press, inactive } = useContinuePress(onPress, disabled);
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState(false);
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(1));
  const nativeDriver = Platform.OS !== 'web';
  const layout = width > 0 ? layoutContinueButton(width) : null;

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

  return (
    <View style={continueButtonFrameStyle()} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {layout ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity, transform: [{ scale }] }]}>
          <Pressable
            style={continueButtonStyles(layout, focused).fill}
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
            <ButtonSurface layout={layout} focused={focused} label={label} />
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

function ButtonSurface({ layout, focused, label }: { layout: ContinueButtonLayout; focused: boolean; label: string }) {
  const styles = continueButtonStyles(layout, focused);
  return (
    <>
      <View pointerEvents="none" style={styles.shadow} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <ButtonBackground layout={layout} focused={focused} />
      </View>
      <View
        pointerEvents="none"
        style={styles.row}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <PlusIcon size={layout.iconSize} />
        <Text
          style={styles.label}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={continueButton.label.minFontScale}
          maxFontSizeMultiplier={continueButton.label.maxFontScale}
        >
          {label}
        </Text>
      </View>
    </>
  );
}
