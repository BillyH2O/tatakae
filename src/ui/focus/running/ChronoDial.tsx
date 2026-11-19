import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { mixHex, withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont } from '../../theme/tokens';
import { chronoGlow, chronoLine, type ChronoTone } from './ChronoParts';

interface Props {
  size: number;
  /** Countdown: 0..1 share already focused; the lit arc is the time left. Null: stopwatch. */
  progress: number | null;
  /** Stopwatch only: focused seconds, the marker sweeps once a minute. */
  focusedSec?: number;
  /** Dims the arc while the session is paused. */
  paused?: boolean;
  tone?: ChronoTone;
  /** How long the gem glides to each new position; the onboarding demo ticks much faster than 1 s. */
  glideMs?: number;
  children: ReactNode;
}

const NUMERALS = [
  { label: 'XII', deg: 0 },
  { label: 'III', deg: 90 },
  { label: 'VI', deg: 180 },
  { label: 'IX', deg: 270 },
] as const;
const TICKS = 60;
const FULL = 359.99;
const GLIDE_MS = 1000;
const GLIDE_MAX_DEG = 30;

/** Point at `deg` degrees clockwise from 12 o'clock. */
function polar(c: number, r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: c + r * Math.sin(rad), y: c - r * Math.cos(rad) };
}

function arcPath(c: number, r: number, from: number, to: number): string {
  const a = polar(c, r, from);
  const b = polar(c, r, to);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

function diamond(x: number, y: number, r: number): string {
  return `${x},${y - r} ${x + r * 0.62},${y} ${x},${y + r} ${x - r * 0.62},${y}`;
}

/**
 * Clock-face timer: Roman numerals, a minute ring of ticks and a glowing arc.
 * Countdown: the arc is the time left and shrinks toward 12 o'clock, a gem marks where it ends.
 * Stopwatch: the full ring glows and the gem sweeps once per minute.
 */
export function ChronoDial({ size, progress, focusedSec = 0, paused = false, tone = 'focus', glideMs = GLIDE_MS, children }: Props) {
  const { palette, colors } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = size / 2;
  const ring = c - Math.max(44, size * 0.14);
  const tickInner = ring + 9;
  const numeralRadius = c - 15;
  const numeralSize = Math.max(13, size * 0.05);

  const countdown = progress !== null;
  const spent = countdown ? Math.min(1, Math.max(0, progress)) : 0;
  const headDeg = countdown ? spent * 360 : ((focusedSec % 60) / 60) * 360;
  const arcFrom = countdown ? headDeg : 0;
  const arcLength = 360 - arcFrom;
  // Stopwatch angle keeps growing past 360 so the gem never spins back at the top of the minute.
  const gemDeg = countdown ? headDeg : focusedSec * 6;
  const [{ rotation, rotate }] = useState(() => {
    const value = new Animated.Value(gemDeg);
    return { rotation: value, rotate: value.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) };
  });
  const lastDeg = useRef(gemDeg);
  useEffect(() => {
    const delta = Math.abs(gemDeg - lastDeg.current);
    lastDeg.current = gemDeg;
    // One tick of travel glides over the next second; a large jump (resume, reset) snaps.
    if (paused || delta === 0 || delta > GLIDE_MAX_DEG) {
      rotation.setValue(gemDeg);
      return;
    }
    const glide = Animated.timing(rotation, {
      toValue: gemDeg,
      duration: glideMs,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    glide.start();
    return () => glide.stop();
  }, [gemDeg, paused, rotation, glideMs]);
  const head = polar(c, ring, 0);
  const lit = paused ? 0.45 : 1;
  const line = chronoLine(palette);
  const glow = chronoGlow(palette, tone);
  const gem = tone === 'break' ? mixHex(palette.secondary, colors.text, 0.45) : palette.figure;

  const arc = (stroke: string, width: number, opacity: number) =>
    arcLength >= FULL ? (
      <Circle cx={c} cy={c} r={ring} stroke={stroke} strokeWidth={width} strokeOpacity={opacity * lit} fill="none" />
    ) : arcLength > 0.5 ? (
      <Path
        d={arcPath(c, ring, arcFrom, 360)}
        stroke={stroke}
        strokeWidth={width}
        strokeOpacity={opacity * lit}
        strokeLinecap="round"
        fill="none"
      />
    ) : null;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`face${id}`} cx={c} cy={c} r={ring} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={palette.abyss} stopOpacity={0.78} />
            <Stop offset="0.8" stopColor={palette.bg} stopOpacity={0.55} />
            <Stop offset="1" stopColor={glow} stopOpacity={0.12} />
          </RadialGradient>
          <LinearGradient id={`arc${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={gem} />
            <Stop offset="1" stopColor={glow} />
          </LinearGradient>
        </Defs>

        <Circle cx={c} cy={c} r={c - 1.5} stroke={line} strokeOpacity={0.28} strokeWidth={0.75} fill="none" />
        <Circle cx={c} cy={c} r={tickInner + 13} stroke={line} strokeOpacity={0.14} strokeWidth={0.75} fill="none" />

        {Array.from({ length: TICKS }, (_, index) => {
          const deg = index * 6;
          const major = index % 5 === 0;
          const passed = countdown && deg < headDeg;
          const a = polar(c, tickInner, deg);
          const b = polar(c, tickInner + (major ? 10 : 5), deg);
          return (
            <Line
              key={index}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={major ? line : colors.textMuted}
              strokeOpacity={(major ? 0.75 : 0.4) * (passed ? 0.35 : 1)}
              strokeWidth={major ? 1.4 : 0.8}
            />
          );
        })}

        <Circle cx={c} cy={c} r={ring - 5} fill={`url(#face${id})`} />
        <Circle cx={c} cy={c} r={ring - 15} stroke={line} strokeOpacity={0.22} strokeWidth={0.75} fill="none" />
        <Circle cx={c} cy={c} r={ring} stroke={withAlpha(glow, 0.16)} strokeWidth={6} fill="none" />

        {arc(glow, 24, 0.07)}
        {arc(glow, 13, 0.16)}
        {arc(`url(#arc${id})`, 6, 1)}
        {arc(colors.text, 1.5, 0.55)}

        {[90, 180, 270].map((deg) => {
          const a = polar(c, ring - 11, deg);
          const b = polar(c, ring + 11, deg);
          return (
            <Line
              key={deg}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={gem}
              strokeOpacity={0.7 * lit}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          );
        })}

      </Svg>

      {/* The gem sits at 12 o'clock on its own layer, turned natively so it glides between ticks. */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: paused ? 0.6 : 1, transform: [{ rotate }] }]}
      >
        <Svg width={size} height={size}>
          <Circle cx={head.x} cy={head.y} r={15} fill={glow} opacity={0.14} />
          <Circle cx={head.x} cy={head.y} r={9} fill={glow} opacity={0.22} />
          <Polygon points={diamond(head.x, head.y, 11)} fill={gem} stroke={colors.text} strokeWidth={1.2} />
          <Polygon points={diamond(head.x, head.y, 4.5)} fill={colors.text} opacity={0.9} />
        </Svg>
      </Animated.View>

      {NUMERALS.map(({ label, deg }) => {
        const p = polar(c, numeralRadius, deg);
        return (
          <Text
            key={label}
            style={[
              styles.numeral,
              { left: p.x - 30, top: p.y - numeralSize * 0.7, fontSize: numeralSize, color: withAlpha(line, 0.55) },
            ]}
            maxFontSizeMultiplier={1}
            importantForAccessibility="no"
            accessibilityElementsHidden
          >
            {label}
          </Text>
        );
      })}

      <View style={[styles.center, { padding: size * 0.2 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  numeral: {
    position: 'absolute',
    width: 60,
    textAlign: 'center',
    fontFamily: rpgFont.display,
  },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
