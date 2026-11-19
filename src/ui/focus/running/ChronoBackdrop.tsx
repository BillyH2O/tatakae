import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { mixHex, withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';
import { chronoGlow, chronoLine, type ChronoTone } from './ChronoParts';

/** Vertical position of the dial's center, as a share of the screen height (matches the running layout). */
export const CHRONO_CENTER_Y = 0.45;

const SPIN_MS = 240_000;
const COUNTER_SPIN_MS = 420_000;
const TWINKLE_MS = 3_400;
const STAR_COUNT = 34;
const RAY_COUNT = 24;

interface Star {
  x: number;
  y: number;
  r: number;
  gold: boolean;
  sparkle: boolean;
  layer: 0 | 1;
}

/** Deterministic pseudo-random sequence: the sky stays the same from one render to the next. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeStars(): Star[] {
  const rand = seeded(1789);
  return Array.from({ length: STAR_COUNT }, (_, index) => {
    const sparkle = rand() < 0.32;
    return {
      x: rand(),
      y: rand(),
      r: sparkle ? 3 + rand() * 5 : 0.6 + rand() * 1.3,
      gold: rand() < 0.45,
      sparkle,
      layer: (index % 2) as 0 | 1,
    };
  });
}

const STARS = makeStars();

/** Four-pointed star with curved sides. */
function sparklePath(x: number, y: number, r: number): string {
  return `M ${x} ${y - r} Q ${x} ${y} ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} Q ${x} ${y} ${x - r} ${y} Q ${x} ${y} ${x} ${y - r} Z`;
}

/** Point at `deg` degrees clockwise from 12 o'clock. */
function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

function arc(cx: number, cy: number, r: number, from: number, to: number): string {
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

/** Loops 0 → 1 forever; a pause freezes it where it is and a resume carries on from there. */
function useSpin(active: boolean, periodMs: number): Animated.Value {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active) return undefined;
    let stopped = false;
    let current: Animated.CompositeAnimation | null = null;
    const step = (from: number) => {
      if (stopped) return;
      value.setValue(from);
      current = Animated.timing(value, {
        toValue: 1,
        duration: periodMs * (1 - from),
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      });
      current.start(({ finished }) => {
        if (finished) step(0);
      });
    };
    value.stopAnimation((at) => step(at >= 1 ? 0 : at));
    return () => {
      stopped = true;
      current?.stop();
    };
  }, [active, periodMs, value]);
  return value;
}

function useTwinkle(active: boolean): Animated.Value {
  const [value] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    if (!active) return undefined;
    const native = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: TWINKLE_MS / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(value, { toValue: 0.5, duration: TWINKLE_MS / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, value]);
  return value;
}

/**
 * Abstract "time" décor behind the running session: a glowing well of light, concentric clock
 * rings drifting slowly, rays and a starfield. Painted from the active palette (`chronoGlow`
 * light, `chronoLine` linework). The rings stop turning while the session is paused. A break
 * floods the screen with the secondary hue so it never reads as focus time.
 */
export function ChronoBackdrop({
  paused = false,
  tone = 'focus',
  centerY,
}: {
  paused?: boolean;
  tone?: ChronoTone;
  /** Window y of the rings' centre, to sit them around a dial placed elsewhere (onboarding demo). */
  centerY?: number;
}) {
  const { colors, palette } = useTheme();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const spin = useSpin(!paused && !reducedMotion, SPIN_MS);
  const counterSpin = useSpin(!paused && !reducedMotion, COUNTER_SPIN_MS);
  const twinkle = useTwinkle(!reducedMotion);

  const cx = width / 2;
  const cy = centerY ?? height * CHRONO_CENTER_Y;
  const reach = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
  const line = chronoLine(palette);
  const glow = chronoGlow(palette, tone);
  const resting = tone === 'break';
  const wash = resting ? palette.secondary : palette.primary;

  const dial = useMemo(() => {
    const radius = width * 0.62;
    const size = radius * 2 + 40;
    const c = size / 2;
    const ticks = Array.from({ length: 120 }, (_, index) => {
      const major = index % 10 === 0;
      const deg = index * 3;
      const a = polar(c, c, radius, deg);
      const b = polar(c, c, radius - (major ? 16 : 7), deg);
      return { key: index, a, b, major };
    });
    return { radius, size, c, ticks };
  }, [width]);

  const outer = useMemo(() => {
    const radius = width * 0.86;
    const size = radius * 2 + 40;
    return { radius, size, c: size / 2 };
  }, [width]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const counterRotate = counterSpin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-360deg'] });
  const twinkleB = twinkle.interpolate({ inputRange: [0.5, 1], outputRange: [1, 0.5] });

  const starLayer = (layer: 0 | 1) => (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      {STARS.filter((star) => star.layer === layer).map((star, index) => {
        const x = star.x * width;
        const y = star.y * height;
        const color = star.gold ? line : colors.text;
        return star.sparkle ? (
          <G key={index}>
            <Circle cx={x} cy={y} r={star.r * 0.9} fill={withAlpha(glow, 0.14)} />
            <Path d={sparklePath(x, y, star.r)} fill={color} opacity={0.85} />
          </G>
        ) : (
          <Circle key={index} cx={x} cy={y} r={star.r} fill={color} opacity={0.7} />
        );
      })}
    </Svg>
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={
          resting
            ? [mixHex(palette.bg, wash, 0.34), mixHex(palette.bg, wash, 0.16), mixHex(palette.abyss, wash, 0.08)]
            : [mixHex(palette.bg, wash, 0.14), palette.bg, palette.abyss]
        }
        locations={[0, 0.48, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="chronoWell" cx={cx} cy={cy} r={width * 0.95} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={glow} stopOpacity={resting ? 0.4 : 0.26} />
            <Stop offset="0.45" stopColor={wash} stopOpacity={resting ? 0.18 : 0.1} />
            <Stop offset="1" stopColor={wash} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        <Rect x={0} y={0} width={width} height={height} fill="url(#chronoWell)" />

        {Array.from({ length: RAY_COUNT }, (_, index) => {
          const deg = (index * 360) / RAY_COUNT + 7.5;
          const a = polar(cx, cy, width * 0.5, deg);
          const b = polar(cx, cy, reach, deg);
          return (
            <Line
              key={index}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={line}
              strokeOpacity={index % 3 === 0 ? 0.1 : 0.05}
              strokeWidth={0.75}
            />
          );
        })}

        <Circle cx={cx} cy={cy} r={width * 0.52} stroke={line} strokeOpacity={0.14} strokeWidth={0.75} fill="none" />
        <Circle cx={cx} cy={cy} r={width * 0.74} stroke={line} strokeOpacity={0.1} strokeWidth={0.75} fill="none" />
        <Circle cx={cx} cy={cy} r={width * 1.08} stroke={line} strokeOpacity={0.12} strokeWidth={1} fill="none" />
        <Circle cx={cx} cy={cy} r={width * 1.42} stroke={line} strokeOpacity={0.07} strokeWidth={0.75} fill="none" />

        <Line x1={0} y1={height * 0.2} x2={width} y2={height * 0.04} stroke={line} strokeOpacity={0.08} strokeWidth={0.75} />
        <Line x1={0} y1={height * 0.7} x2={width} y2={height * 0.93} stroke={line} strokeOpacity={0.07} strokeWidth={0.75} />
        <Line x1={width * 0.08} y1={height} x2={width * 0.95} y2={height * 0.55} stroke={line} strokeOpacity={0.05} strokeWidth={0.75} />

        <Path d={arc(cx, height * 0.1, width * 0.2, 285, 435)} stroke={line} strokeOpacity={0.35} strokeWidth={1} fill="none" />
        <Path d={sparklePath(cx, height * 0.1 - width * 0.2, 7)} fill={line} opacity={0.75} />
        <Path d={arc(cx, height + width * 0.04, width * 0.24, 290, 430)} stroke={line} strokeOpacity={0.3} strokeWidth={1} fill="none" />
        <Path d={sparklePath(cx, height + width * 0.04 - width * 0.24, 8)} fill={line} opacity={0.6} />
      </Svg>

      <Animated.View
        style={[
          styles.spinner,
          { width: dial.size, height: dial.size, left: cx - dial.c, top: cy - dial.c, transform: [{ rotate }] },
        ]}
      >
        <Svg width={dial.size} height={dial.size}>
          <Circle cx={dial.c} cy={dial.c} r={dial.radius} stroke={line} strokeOpacity={0.2} strokeWidth={1} fill="none" />
          <Circle
            cx={dial.c}
            cy={dial.c}
            r={dial.radius - 24}
            stroke={line}
            strokeOpacity={0.12}
            strokeWidth={0.75}
            strokeDasharray="2 7"
            fill="none"
          />
          {dial.ticks.map((tick) => (
            <Line
              key={tick.key}
              x1={tick.a.x}
              y1={tick.a.y}
              x2={tick.b.x}
              y2={tick.b.y}
              stroke={line}
              strokeOpacity={tick.major ? 0.32 : 0.14}
              strokeWidth={tick.major ? 1.2 : 0.75}
            />
          ))}
        </Svg>
      </Animated.View>

      <Animated.View
        style={[
          styles.spinner,
          { width: outer.size, height: outer.size, left: cx - outer.c, top: cy - outer.c, transform: [{ rotate: counterRotate }] },
        ]}
      >
        <Svg width={outer.size} height={outer.size}>
          <Circle
            cx={outer.c}
            cy={outer.c}
            r={outer.radius}
            stroke={line}
            strokeOpacity={0.16}
            strokeWidth={1}
            strokeDasharray="1 10"
            fill="none"
          />
          {[0, 90, 180, 270].map((deg) => {
            const p = polar(outer.c, outer.c, outer.radius, deg + 45);
            return <Path key={deg} d={sparklePath(p.x, p.y, 6)} fill={line} opacity={0.45} />;
          })}
        </Svg>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, { opacity: twinkle }]}>{starLayer(0)}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: twinkleB }]}>{starLayer(1)}</Animated.View>

      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="chronoVignette" cx={cx} cy={cy} r={reach} gradientUnits="userSpaceOnUse">
            <Stop offset="0.55" stopColor={palette.abyss} stopOpacity={0} />
            <Stop offset="1" stopColor={palette.abyss} stopOpacity={0.75} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#chronoVignette)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  spinner: { position: 'absolute' },
});
