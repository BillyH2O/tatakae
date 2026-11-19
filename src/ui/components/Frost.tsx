import { BlurView } from 'expo-blur';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { withAlpha } from '../theme/color';
import type { Palette } from '../theme/palettes';

/**
 * Frosted glass of the Home quest card: what sits behind is blurred, and the surface keeps its
 * own colour at partial opacity so that blur shows through.
 */
export const FROST = {
  intensity: 30,
  /** Opacity of the surface colour over the blur. */
  alpha: 0.6,
  pressedAlpha: 0.75,
  /** Accent rim around a frosted surface. */
  rimAlpha: 0.22,
} as const;

/** `color` at the frosted opacity (a little denser while pressed). */
export function frostTint(color: string, pressed = false): string {
  return withAlpha(color, pressed ? FROST.pressedAlpha : FROST.alpha);
}

/** Background and rim of a plain frosted surface, steeped in the realm's background colour. */
export function frostSurface(palette: Palette, pressed = false): ViewStyle {
  return {
    backgroundColor: frostTint(palette.bg, pressed),
    borderColor: withAlpha(palette.secondary, pressed ? 0.5 : FROST.rimAlpha),
  };
}

/** Blur layer filling its parent. The parent clips it (`overflow: 'hidden'`) to its corners. */
export function FrostBlur({ style }: { style?: StyleProp<ViewStyle> }) {
  return <BlurView intensity={FROST.intensity} tint="dark" pointerEvents="none" style={[StyleSheet.absoluteFill, style]} />;
}
