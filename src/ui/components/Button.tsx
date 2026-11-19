import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { en } from '../../i18n/en';
import { playPressHaptic } from '../../services/feedback';
import { effectForButtonVariant, playUiEffect } from '../audio/playUiEffect';
import { mixHex, withAlpha } from '../theme/color';
import type { Palette } from '../theme/palettes';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, rpgFont, space, touch, type, type ThemeColors } from '../theme/tokens';
import { FrostBlur, frostTint } from './Frost';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * Look of a primary button, all painted from the palette's `secondary`.
 * - `flat`: solid fill.
 * - `gem`: lit-from-above gradient with a glow. `bevel`: gem on a darker lip that sinks on press.
 * - `rune`: dark glass, outline and text in the accent. `neon`: same with an inner glow, like a lit tube.
 * - `glass`: frosted accent tint with a sheen on the top half. `tonal`: soft accent tint, no outline.
 * - `duo`: horizontal gradient from `secondary` to `primaryBright`.
 * - `notched`: gem fill in a frame with cut corners (game HUD).
 */
export type ButtonFinish = 'flat' | 'gem' | 'bevel' | 'rune' | 'neon' | 'glass' | 'tonal' | 'duo' | 'notched';

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'ghost' | 'danger';
  icon?: IconName;
  /** Taller button for the main action of a screen. */
  large?: boolean;
  /** Primary only; `gem` unless a screen asks for another look. */
  finish?: ButtonFinish;
  accessibilityLabel?: string;
  children?: ReactNode;
  /**
   * Frosted glass: the variant's colour at partial opacity over a blur of what sits behind, with
   * light ink. Replaces the primary `finish`.
   */
  frost?: boolean;
}

/** Size of the cut on each corner of a `notched` button. */
const NOTCH = 9;

export function Button({
  label,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  icon,
  large,
  finish = 'gem',
  accessibilityLabel,
  frost = false,
}: Props) {
  const { palette, colors } = useTheme();
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';
  const inactive = Boolean(disabled || loading);
  // Disabled reads as a neutral surface, not a faded action: same look for every variant.
  const off = Boolean(disabled) && !loading;
  const look = isPrimary && !off && !frost ? finish : null;
  const ink = off ? colors.textMuted : look ? finishInk(look, palette, colors) : colors.text;
  // Frosted fill: secondary for primary, danger red, and the raised night surface for ghost.
  const frostHue = isPrimary ? palette.secondary : isDanger ? colors.danger : colors.nightRaised;
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <Pressable
      onPress={() => {
        playUiEffect(
          label === en.common.back ? 'back' : label === en.common.cancel ? 'cancel' : effectForButtonVariant(variant),
        );
        if (variant !== 'ghost') playPressHaptic();
        onPress();
      }}
      onLayout={
        look === 'notched'
          ? (event) => setSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })
          : undefined
      }
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        large && styles.large,
        off
          ? [styles.outlined, { backgroundColor: colors.nightRaised, borderColor: colors.border }]
          : frost
            ? [
                styles.outlined,
                styles.clip,
                {
                  backgroundColor: frostTint(frostHue, pressed),
                  borderColor: isPrimary || isDanger ? withAlpha(frostHue, pressed ? 1 : 0.7) : withAlpha(palette.secondary, 0.22),
                },
              ]
          : look
            ? finishStyle(look, palette, colors, pressed)
            : isDanger
              ? [
                  styles.outlined,
                  {
                    borderColor: colors.danger,
                    backgroundColor: withAlpha(colors.danger, 0.28),
                    boxShadow: `0 0 ${pressed ? 18 : 12}px ${withAlpha(colors.danger, pressed ? 0.6 : 0.4)}`,
                  },
                ]
              : [
                  styles.outlined,
                  {
                    backgroundColor: withAlpha(colors.nightRaised, 0.7),
                    borderColor: pressed ? colors.borderStrong : colors.border,
                  },
                ],
        loading && styles.loading,
        pressed && !inactive && look !== 'bevel' && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={inactive} aria-busy={Boolean(loading)}
    >
      {frost && !off ? <FrostBlur /> : null}
      {look === 'notched' ? <NotchedFrame width={size.width} height={size.height} color={palette.secondary} /> : null}
      {look ? <FinishLayer look={look} palette={palette} /> : null}
      {loading ? (
        <ActivityIndicator size="small" color={ink} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon} size={large ? 24 : 20} color={ink} />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: ink },
          large && styles.labelLarge,
          (look === 'rune' || look === 'neon' || look === 'notched') && styles.labelCaps,
          look === 'neon' && { textShadowColor: palette.secondary, textShadowRadius: 8 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function finishInk(look: ButtonFinish, palette: Palette, colors: ThemeColors): string {
  switch (look) {
    case 'rune':
      return mixHex(palette.secondary, '#FFFFFF', 0.2);
    case 'neon':
      return mixHex(palette.secondary, '#FFFFFF', 0.45);
    case 'tonal':
      return mixHex(palette.secondary, '#FFFFFF', 0.25);
    case 'glass':
      return colors.text;
    default:
      return colors.bg;
  }
}

function finishStyle(look: ButtonFinish, palette: Palette, colors: ThemeColors, pressed: boolean): StyleProp<ViewStyle> {
  const accent = palette.secondary;
  const glow = (rest: number, hit: number, alpha: number, hitAlpha: number) =>
    `0 0 ${pressed ? hit : rest}px ${withAlpha(accent, pressed ? hitAlpha : alpha)}`;
  switch (look) {
    case 'gem':
      return [styles.clip, { backgroundColor: accent, boxShadow: glow(14, 22, 0.5, 0.75) }];
    case 'bevel':
      return [
        styles.clip,
        styles.bevel,
        pressed && styles.bevelPressed,
        {
          backgroundColor: accent,
          borderBottomColor: mixHex(accent, '#000000', 0.45),
          boxShadow: glow(14, 22, 0.5, 0.75),
        },
      ];
    case 'rune':
      return [
        styles.outlinedThick,
        { borderColor: accent, backgroundColor: withAlpha(accent, pressed ? 0.24 : 0.14), boxShadow: glow(12, 18, 0.45, 0.7) },
      ];
    case 'neon':
      return [
        styles.outlinedThick,
        {
          borderColor: mixHex(accent, '#FFFFFF', 0.3),
          backgroundColor: colors.night,
          boxShadow: `inset 0 0 ${pressed ? 16 : 10}px ${withAlpha(accent, 0.65)}, ${glow(10, 18, 0.55, 0.8)}`,
        },
      ];
    case 'glass':
      return [
        styles.clip,
        styles.outlined,
        {
          borderColor: withAlpha(accent, pressed ? 0.95 : 0.65),
          backgroundColor: withAlpha(accent, pressed ? 0.34 : 0.22),
          boxShadow: pressed ? glow(0, 14, 0, 0.5) : undefined,
        },
      ];
    case 'tonal':
      return [styles.primary, { backgroundColor: withAlpha(accent, pressed ? 0.32 : 0.2) }];
    case 'duo':
      return [
        styles.clip,
        { backgroundColor: accent, boxShadow: `0 0 ${pressed ? 22 : 14}px ${withAlpha(palette.primaryBright, pressed ? 0.7 : 0.45)}` },
      ];
    case 'notched':
      return styles.notched;
    default:
      return [styles.primary, { backgroundColor: accent }, pressed && { boxShadow: glow(0, 14, 0, 0.7) }];
  }
}

/** Gradient and sheen painted under the label, for the finishes that have one. */
function FinishLayer({ look, palette }: { look: ButtonFinish; palette: Palette }) {
  const accent = palette.secondary;
  if (look === 'gem' || look === 'bevel') {
    return (
      <>
        <LinearGradient
          colors={[mixHex(accent, '#FFFFFF', 0.38), accent, mixHex(accent, '#000000', 0.16)]}
          locations={[0, 0.5, 1]}
          style={styles.fill}
          pointerEvents="none"
        />
        <View style={[styles.shine, { backgroundColor: withAlpha('#FFFFFF', 0.55) }]} pointerEvents="none" />
      </>
    );
  }
  if (look === 'glass') {
    return (
      <LinearGradient
        colors={[withAlpha('#FFFFFF', 0.24), withAlpha('#FFFFFF', 0.04), withAlpha('#FFFFFF', 0)]}
        locations={[0, 0.5, 0.51]}
        style={styles.fill}
        pointerEvents="none"
      />
    );
  }
  if (look === 'duo') {
    return (
      <>
        <LinearGradient
          colors={[accent, palette.primaryBright]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.fill}
          pointerEvents="none"
        />
        <View style={[styles.shine, { backgroundColor: withAlpha('#FFFFFF', 0.45) }]} pointerEvents="none" />
      </>
    );
  }
  return null;
}

/** Cut-corner frame of a `notched` button: lit gradient fill, light edge, faint outer halo. */
function NotchedFrame({ width, height, color }: { width: number; height: number; color: string }) {
  const id = `notch${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (width === 0) return null;
  const outline = (inset: number) => {
    const c = NOTCH - inset * 0.4;
    const [l, t, r, b] = [inset, inset, width - inset, height - inset];
    return `M ${l + c} ${t} H ${r - c} L ${r} ${t + c} V ${b - c} L ${r - c} ${b} H ${l + c} L ${l} ${b - c} V ${t + c} Z`;
  };
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <SvgGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={mixHex(color, '#FFFFFF', 0.38)} />
          <Stop offset="0.5" stopColor={color} />
          <Stop offset="1" stopColor={mixHex(color, '#000000', 0.18)} />
        </SvgGradient>
      </Defs>
      <Path d={outline(0.5)} fill="none" stroke={color} strokeWidth={3} opacity={0.35} />
      <Path d={outline(1.5)} fill={`url(#${id})`} stroke={mixHex(color, '#FFFFFF', 0.5)} strokeWidth={1} />
      <Path d={outline(4.5)} fill="none" stroke={mixHex(color, '#000000', 0.35)} strokeWidth={0.6} opacity={0.6} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touch.min,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  large: { minHeight: 54 },
  primary: { borderWidth: border.thin, borderColor: 'transparent' },
  outlined: { borderWidth: border.thin },
  outlinedThick: { borderWidth: 1.5 },
  clip: { overflow: 'hidden' },
  bevel: { borderBottomWidth: 4 },
  bevelPressed: { borderBottomWidth: 1, transform: [{ translateY: 3 }] },
  notched: { borderRadius: 0, backgroundColor: 'transparent' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  shine: { position: 'absolute', top: 1, left: space.md, right: space.md, height: 1, borderRadius: 1 },
  pressed: { transform: [{ scale: 0.97 }] },
  loading: { opacity: 0.8 },
  label: { ...type.body, fontWeight: '600', fontFamily: rpgFont.hudMedium },
  labelCaps: { textTransform: 'uppercase', letterSpacing: 1.2 },
  labelLarge: { fontSize: 17, lineHeight: 22, fontWeight: '600', fontFamily: rpgFont.hudMedium },
});
