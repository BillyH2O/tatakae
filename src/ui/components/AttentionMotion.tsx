import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';

/**
 * Idle motion that draws the eye to a screen's main action.
 * - `breathe`: slow swell and settle.
 * - `float`: drifts up and down, like a hovering HUD element.
 * - `heartbeat`: two quick beats, then a rest.
 * - `shimmer`: a band of light sweeps across, then a rest.
 * - `aura`: a glow ring grows out from behind and fades.
 * - `nudge`: a short side-to-side tilt every few seconds.
 * - `glint`: two star sparkles flash on the frame, one after the other.
 * - `scan`: a bright HUD line sweeps from top to bottom.
 * - `sparkles`: motes of light rise from the button and fade.
 * - `flare`: the button flashes white while a bloom swells behind it.
 */
export type AttentionMotionKind =
  | 'none'
  | 'breathe'
  | 'float'
  | 'heartbeat'
  | 'shimmer'
  | 'aura'
  | 'nudge'
  | 'glint'
  | 'scan'
  | 'sparkles'
  | 'flare';

interface Props {
  kind: AttentionMotionKind;
  children: ReactNode;
  /** Shimmer and aura color; defaults to the palette's `secondary`. */
  color?: string;
  /** Keeps the shimmer and aura off the pointed ends of a hexagonal frame. */
  inset?: number;
}

/** Wraps a button with an idle motion. Shows the button still when the system asks for reduced motion. */
export function AttentionMotion({ kind, children, color, inset = 24 }: Props) {
  const { palette } = useTheme();
  const reducedMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [box, setBox] = useState({ width: 0, height: 0 });
  const width = box.width;
  const nativeDriver = Platform.OS !== 'web';
  const moving = kind !== 'none' && !reducedMotion;
  const tone = color ?? palette.secondary;

  useEffect(() => {
    if (!moving) return;
    progress.setValue(0);
    const { duration, rest, easing } = TIMING[kind];
    const steps = [Animated.timing(progress, { toValue: 1, duration, easing, useNativeDriver: nativeDriver })];
    if (rest > 0) steps.push(Animated.delay(rest));
    const loop = Animated.loop(Animated.sequence(steps));
    loop.start();
    return () => loop.stop();
  }, [kind, moving, progress, nativeDriver]);

  if (!moving) return <View>{children}</View>;

  const transform =
    kind === 'breathe'
      ? [{ scale: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.03, 1] }) }]
      : kind === 'float'
        ? [{ translateY: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -5, 0] }) }]
        : kind === 'heartbeat'
          ? [
              {
                scale: progress.interpolate({
                  inputRange: [0, 0.15, 0.3, 0.45, 0.6, 1],
                  outputRange: [1, 1.05, 1, 1.035, 1, 1],
                }),
              },
            ]
          : kind === 'nudge'
            ? [
                {
                  rotate: progress.interpolate({
                    inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
                    outputRange: ['0deg', '-1.6deg', '1.6deg', '-1deg', '0.6deg', '0deg'],
                  }),
                },
              ]
            : [];

  return (
    <View
      onLayout={(event) =>
        setBox({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })
      }
    >
      {kind === 'flare' ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.aura,
            {
              left: inset,
              right: inset,
              borderWidth: 0,
              backgroundColor: withAlpha(tone, 0.25),
              boxShadow: `0 0 34px 10px ${withAlpha(tone, 0.75)}`,
              opacity: progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 0] }),
            },
          ]}
        />
      ) : null}
      {kind === 'aura' ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.aura,
            {
              left: inset,
              right: inset,
              borderColor: withAlpha(tone, 0.9),
              boxShadow: `0 0 18px 4px ${withAlpha(tone, 0.6)}`,
              opacity: progress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.75, 0] }),
              transform: [
                { scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) },
                { scaleY: progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.45] }) },
              ],
            },
          ]}
        />
      ) : null}
      <Animated.View style={{ transform }}>{children}</Animated.View>
      {kind === 'shimmer' && width > 0 ? (
        <View pointerEvents="none" style={[styles.clip, { left: inset, right: inset }]}>
          <Animated.View
            style={[
              styles.band,
              {
                transform: [
                  { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-BAND, width] }) },
                  { skewX: '-20deg' },
                ],
              },
            ]}
          >
            <LinearGradient
              colors={[withAlpha('#FFFFFF', 0), withAlpha('#FFFFFF', 0.45), withAlpha('#FFFFFF', 0)]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </View>
      ) : null}
      {kind === 'flare' ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.clip,
            {
              left: inset,
              right: inset,
              backgroundColor: '#FFFFFF',
              opacity: progress.interpolate({ inputRange: [0, 0.2, 0.6, 1], outputRange: [0, 0.32, 0, 0] }),
            },
          ]}
        />
      ) : null}
      {kind === 'scan' && box.height > 0 ? (
        <View pointerEvents="none" style={[styles.clip, { left: inset, right: inset }]}>
          <Animated.View
            style={[
              styles.scan,
              { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-SCAN, box.height] }) }] },
            ]}
          >
            <LinearGradient
              colors={[withAlpha(tone, 0), withAlpha(tone, 0.45), withAlpha(tone, 0)]}
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.scanLine, { boxShadow: `0 0 8px 2px ${withAlpha(tone, 0.9)}` }]} />
          </Animated.View>
        </View>
      ) : null}
      {kind === 'glint' && box.height > 0
        ? GLINTS.map((glint) => {
            const range = [0, glint.start, glint.start + 0.12, glint.start + 0.28, 1];
            return (
              <Animated.View
                key={glint.id}
                pointerEvents="none"
                style={[
                  styles.glint,
                  {
                    left: box.width * glint.x - GLINT / 2,
                    top: box.height * glint.y - GLINT / 2,
                    opacity: progress.interpolate({ inputRange: range, outputRange: [0, 0, 1, 0, 0] }),
                    transform: [
                      { scale: progress.interpolate({ inputRange: range, outputRange: [0.2, 0.2, 1.15, 0.3, 0.2] }) },
                      { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '120deg'] }) },
                    ],
                  },
                ]}
              >
                <Sparkle color={tone} />
              </Animated.View>
            );
          })
        : null}
      {kind === 'sparkles' && box.height > 0
        ? MOTES.map((mote, index) => {
            const start = (index / MOTES.length) * 0.6;
            const range = [0, start, start + 0.2, start + 0.4, 1];
            const rise = box.height * 0.95;
            return (
              <Animated.View
                key={mote.x}
                pointerEvents="none"
                style={[
                  styles.mote,
                  {
                    width: mote.size,
                    height: mote.size,
                    borderRadius: mote.size / 2,
                    left: box.width * mote.x,
                    top: box.height * 0.55,
                    backgroundColor: index % 2 === 0 ? '#FFFFFF' : tone,
                    boxShadow: `0 0 6px 2px ${withAlpha(tone, 0.85)}`,
                    opacity: progress.interpolate({ inputRange: range, outputRange: [0, 0, 1, 0, 0] }),
                    transform: [
                      {
                        translateY: progress.interpolate({
                          inputRange: range,
                          outputRange: [0, 0, -rise / 2, -rise, -rise],
                        }),
                      },
                    ],
                  },
                ]}
              />
            );
          })
        : null}
    </View>
  );
}

/** Four-point star with a soft glow, drawn white over the accent. */
function Sparkle({ color }: { color: string }) {
  const c = GLINT / 2;
  const star = (tip: number, waist: number) =>
    `M ${c} ${tip} L ${c + waist} ${c - waist} L ${GLINT - tip} ${c} L ${c + waist} ${c + waist} ` +
    `L ${c} ${GLINT - tip} L ${c - waist} ${c + waist} L ${tip} ${c} L ${c - waist} ${c - waist} Z`;
  return (
    <Svg width={GLINT} height={GLINT}>
      <Path d={star(0, 2.4)} fill={color} opacity={0.6} />
      <Path d={star(4, 1.4)} fill="#FFFFFF" />
    </Svg>
  );
}

/** Size of a glint star. */
const GLINT = 26;
/** Where the glints appear (fractions of the button box) and when (fraction of the cycle). */
const GLINTS = [
  { id: 'a', x: 0.24, y: 0.14, start: 0 },
  { id: 'b', x: 0.78, y: 0.86, start: 0.35 },
] as const;
/** Height of the scan band. */
const SCAN = 22;
/** Light motes: horizontal position (fraction of width) and diameter. */
const MOTES = [
  { x: 0.18, size: 4 },
  { x: 0.34, size: 3 },
  { x: 0.5, size: 5 },
  { x: 0.63, size: 3 },
  { x: 0.76, size: 4 },
  { x: 0.42, size: 3 },
  { x: 0.86, size: 3 },
] as const;

/** Width of the shimmer light band. */
const BAND = 70;

const TIMING: Record<
  Exclude<AttentionMotionKind, 'none'>,
  { duration: number; rest: number; easing: (value: number) => number }
> = {
  breathe: { duration: 2600, rest: 0, easing: Easing.inOut(Easing.sin) },
  float: { duration: 3200, rest: 0, easing: Easing.inOut(Easing.sin) },
  heartbeat: { duration: 1100, rest: 1400, easing: Easing.linear },
  shimmer: { duration: 1100, rest: 2200, easing: Easing.inOut(Easing.quad) },
  aura: { duration: 1800, rest: 600, easing: Easing.out(Easing.quad) },
  nudge: { duration: 700, rest: 3300, easing: Easing.linear },
  glint: { duration: 1800, rest: 1400, easing: Easing.linear },
  scan: { duration: 1500, rest: 1800, easing: Easing.inOut(Easing.quad) },
  sparkles: { duration: 2600, rest: 0, easing: Easing.linear },
  flare: { duration: 1000, rest: 2400, easing: Easing.out(Easing.quad) },
};

const styles = StyleSheet.create({
  aura: { position: 'absolute', top: 6, bottom: 6, borderWidth: 2, borderRadius: 12 },
  clip: { position: 'absolute', top: 4, bottom: 4, overflow: 'hidden', borderRadius: 8 },
  band: { position: 'absolute', top: 0, bottom: 0, width: BAND },
  scan: { position: 'absolute', left: 0, right: 0, height: SCAN, justifyContent: 'center' },
  scanLine: { height: 2, backgroundColor: '#FFFFFF' },
  glint: { position: 'absolute', width: GLINT, height: GLINT },
  mote: { position: 'absolute' },
});
