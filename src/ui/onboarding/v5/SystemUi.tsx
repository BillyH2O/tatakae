import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';

import { holoSchemePaint } from '../../components/holoSchemes';
import { withAlpha } from '../../theme/color';
import { font } from '../../theme/fonts';
import { useTheme } from '../../theme/ThemeProvider';
import { space } from '../../theme/tokens';

const native = Platform.OS !== 'web';

/** The System's ink: the same frame, lines and gems as the holographic buttons (`deep` scheme). */
export function useSystemPaint() {
  const { palette } = useTheme();
  return useMemo(() => holoSchemePaint('deep', palette, false), [palette]);
}

/** A four-point star, the app's ornament (the sparkle on the buttons, the stars of the night). */
export function Star({ size, color, glow }: { size: number; color: string; glow?: string }) {
  return (
    <View style={glow ? { boxShadow: `0 0 ${Math.round(size)}px ${glow}`, borderRadius: size } : undefined}>
      <Svg width={size} height={size} viewBox="-1 -1 2 2">
        <Path d="M0 -1 C0.12 -0.12 0.12 -0.12 1 0 C0.12 0.12 0.12 0.12 0 1 C-0.12 0.12 -0.12 0.12 -1 0 C-0.12 -0.12 -0.12 -0.12 0 -1 Z" fill={color} />
      </Svg>
    </View>
  );
}

/** A title set between two gold hairlines and two stars: "— ✦ STATUS ✦ —". */
export function OrnatePlate({ label, align = 'center' }: { label: string; align?: 'center' | 'left' }) {
  const paint = useSystemPaint();
  const line = (flip: boolean) => (
    <LinearGradient
      colors={flip ? [withAlpha(paint.ornament, 0.9), withAlpha(paint.ornament, 0)] : [withAlpha(paint.ornament, 0), withAlpha(paint.ornament, 0.9)]}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={styles.plateLine}
    />
  );
  return (
    <View style={[styles.plate, align === 'left' && styles.plateLeft]} accessibilityRole="header">
      {align === 'center' ? line(false) : null}
      <Star size={9} color={paint.ornament} />
      <Text style={[styles.plateLabel, { color: paint.ornament }]}>{label.toUpperCase()}</Text>
      <Star size={9} color={paint.ornament} />
      {line(true)}
    </View>
  );
}

/** A thin gold rule with a star in its middle, between two parts of a window. */
export function OrnateRule() {
  const paint = useSystemPaint();
  return (
    <View style={styles.rule}>
      <LinearGradient colors={[withAlpha(paint.hairline, 0), withAlpha(paint.hairline, 0.6)]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.ruleLine} />
      <Star size={8} color={paint.ornament} />
      <LinearGradient colors={[withAlpha(paint.hairline, 0.6), withAlpha(paint.hairline, 0)]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.ruleLine} />
    </View>
  );
}

const CUT = 14;
const INNER = 5;

function chamfered(width: number, height: number, inset: number, cut: number): string {
  const l = inset;
  const t = inset;
  const r = width - inset;
  const b = height - inset;
  const c = Math.max(2, cut - inset * 0.6);
  return `M ${l + c} ${t} H ${r - c} L ${r} ${t + c} V ${b - c} L ${r - c} ${b} H ${l + c} L ${l} ${b - c} V ${t + c} Z`;
}

function gem(x: number, y: number, r: number): string {
  return `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`;
}

/**
 * A System window, cut like the holographic buttons: a chamfered frame with an inner line, gems on
 * its edges, the realm's night inside with a breath of its light at the top. It rises in on mount.
 * `translucent` thins the night so a living background (Home's video) still shows through.
 */
export function SystemWindow({
  plate,
  children,
  reducedMotion,
  translucent = false,
}: {
  plate?: string;
  children: ReactNode;
  reducedMotion: boolean;
  translucent?: boolean;
}) {
  const { colors } = useTheme();
  const paint = useSystemPaint();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [rise] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) return;
    Animated.timing(rise, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [rise, reducedMotion]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((current) => (current && current.width === width && current.height === height ? current : { width, height }));
  };

  return (
    <Animated.View
      onLayout={onLayout}
      style={[
        styles.window,
        {
          boxShadow: `0 0 34px ${withAlpha(paint.halo, 0.22)}`,
          opacity: rise,
          transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }, { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }],
        },
      ]}
    >
      <LinearGradient
        colors={
          translucent
            ? [withAlpha(paint.halo, 0.14), withAlpha(colors.night, 0.55), withAlpha(colors.abyss, 0.72)]
            : [withAlpha(paint.halo, 0.16), withAlpha(colors.night, 0.9), withAlpha(colors.abyss, 0.94)]
        }
        locations={[0, 0.35, 1]}
        style={[StyleSheet.absoluteFill, styles.windowFill]}
      />
      {size ? (
        <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={chamfered(size.width, size.height, 0.75, CUT)} fill="none" stroke={paint.frame} strokeWidth={1.4} />
          <Path d={chamfered(size.width, size.height, INNER, CUT)} fill="none" stroke={withAlpha(paint.innerLine, 0.45)} strokeWidth={0.8} />
          <Polygon points={gem(size.width / 2, 0.75, 4.5)} fill={paint.ornament} />
          <Polygon points={gem(size.width / 2, size.height - 0.75, 4.5)} fill={paint.ornament} />
          <Polygon points={gem(0.75, size.height / 2, 3.5)} fill={paint.ornament} />
          <Polygon points={gem(size.width - 0.75, size.height / 2, 3.5)} fill={paint.ornament} />
        </Svg>
      ) : null}
      <View style={styles.windowBody}>
        {plate ? <OrnatePlate label={plate} /> : null}
        {children}
      </View>
    </Animated.View>
  );
}

/**
 * The rank, in a gem: a diamond with the frame's double line. `rank` null is a sealed rank ("?"),
 * before the awakening.
 */
export function RankGem({ rank, size = 64 }: { rank: string | null; size?: number }) {
  const { colors } = useTheme();
  const paint = useSystemPaint();
  const sealed = rank === null;
  const side = size / Math.SQRT2;
  return (
    <View style={[styles.gemBox, { width: size, height: size }]}>
      <View
        style={[
          styles.gemOuter,
          {
            width: side,
            height: side,
            borderColor: sealed ? withAlpha(paint.frame, 0.45) : paint.frame,
            backgroundColor: sealed ? withAlpha(colors.night, 0.8) : withAlpha(paint.halo, 0.22),
            boxShadow: sealed ? undefined : `0 0 22px ${withAlpha(paint.halo, 0.65)}`,
          },
        ]}
      >
        <View style={[styles.gemInner, { borderColor: withAlpha(paint.innerLine, sealed ? 0.25 : 0.6) }]} />
      </View>
      <Text
        style={[
          styles.gemLetter,
          { fontSize: size * 0.42, color: sealed ? colors.textFaint : colors.text, textShadowColor: sealed ? 'transparent' : withAlpha(paint.starGlow, 0.9) },
        ]}
      >
        {sealed ? '?' : rank}
      </Text>
    </View>
  );
}

/** A deterministic 0..1 spread, so the rain looks random but never jumps between renders. */
function spread(index: number, salt: number): number {
  const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const RAIN = 26;

/** Stars falling slowly over the page, gold and the realm's light: the level up's rain. */
export function StarRain({ height, reducedMotion }: { height: number; reducedMotion: boolean }) {
  const paint = useSystemPaint();
  const drops = useMemo(
    () =>
      Array.from({ length: RAIN }, (_, index) => ({
        left: `${Math.round(spread(index, 1) * 96)}%` as const,
        size: 6 + Math.round(spread(index, 2) * 10),
        delay: Math.round(spread(index, 3) * 2600),
        duration: 3200 + Math.round(spread(index, 4) * 2600),
        gold: spread(index, 5) > 0.45,
      })),
    [],
  );
  const [values] = useState(() => drops.map(() => new Animated.Value(0)));

  useEffect(() => {
    if (reducedMotion) return;
    const loops = values.map((value, index) => {
      const drop = drops[index];
      return Animated.loop(
        Animated.sequence([
          Animated.delay(drop?.delay ?? 0),
          Animated.timing(value, { toValue: 1, duration: drop?.duration ?? 4000, easing: Easing.linear, useNativeDriver: native }),
        ]),
      );
    });
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [values, drops, reducedMotion]);

  if (reducedMotion) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {drops.map((drop, index) => {
        const value = values[index];
        if (!value) return null;
        return (
          <Animated.View
            key={index}
            style={{
              position: 'absolute',
              top: 0,
              left: drop.left,
              opacity: value.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 0.9, 0] }),
              transform: [
                { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [-30, height + 30] }) },
                { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', index % 2 ? '160deg' : '-160deg'] }) },
              ],
            }}
          >
            <Star size={drop.size} color={drop.gold ? paint.ornament : paint.starGlow} glow={withAlpha(drop.gold ? paint.ornament : paint.starGlow, 0.7)} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  plateLeft: { justifyContent: 'flex-start' },
  plateLine: { flex: 1, height: 1, maxWidth: 70 },
  plateLabel: { fontFamily: font.button, fontSize: 12, letterSpacing: 2.6 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ruleLine: { flex: 1, height: 1 },
  window: { borderRadius: 4 },
  windowFill: { margin: 2, borderRadius: 10 },
  windowBody: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.lg + 2, gap: space.md },
  gemBox: { alignItems: 'center', justifyContent: 'center' },
  gemOuter: { position: 'absolute', borderWidth: 1.5, transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center' },
  gemInner: { position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, borderWidth: 1 },
  gemLetter: { fontFamily: font.button, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 12 },
});
