import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';

const NATIVE = Platform.OS !== 'web';
const SCAN_MS = 1100;
const SETTLE_MS = 1800;
const EXIT_MS = 520;
const DRIFT_MS = 9000;

interface Layer {
  id: number;
  source: ImageSource;
  leaving: boolean;
}

/**
 * The art behind the thread, on the top of the page only: it fades into the night well before the
 * thread's latest lines, so it never sits under the words being read. A new picture is scanned in
 * by the System (a lit line sweeps down and uncovers it) and settles from a slight zoom, then
 * drifts slowly while it stays; the old one sinks and fades under it. `null` clears the stage.
 */
export function IllustrationStage({
  source,
  artKey,
  height,
  reducedMotion,
  glow = 0,
  veil = 'band',
  lift = 0,
  children,
}: {
  source: ImageSource | null;
  /** Changes when the picture changes: a new key scans a new layer in. */
  artKey: string | null;
  height: number;
  reducedMotion: boolean;
  /** 0..1: the realm's light rising over the art (e.g. one step per stat picked). */
  glow?: number;
  /** `band`: the art clear up top, falling into the night; `deep`: veiled all over, for words set on it. */
  veil?: 'band' | 'deep';
  /** Px the whole stage slides up (its fade with it), to leave room to a tall answer panel below. */
  lift?: number;
  /** Drawn over the art, under nothing (badges lighting up on it). */
  children?: ReactNode;
}) {
  const { colors, palette } = useTheme();
  const [layers, setLayers] = useState<readonly Layer[]>([]);
  const nextId = useRef(0);
  const [light] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(lift));

  useEffect(() => {
    setLayers((current) => {
      const leaving = current.map((layer) => ({ ...layer, leaving: true }));
      if (!artKey || !source) return leaving;
      nextId.current += 1;
      return [...leaving, { id: nextId.current, source, leaving: false }];
    });
    // Only a new key brings a new layer; the source object may be rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artKey]);

  useEffect(() => {
    Animated.timing(light, { toValue: glow, duration: reducedMotion ? 0 : 600, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  }, [glow, light, reducedMotion]);

  useEffect(() => {
    Animated.spring(rise, { toValue: lift, stiffness: 110, damping: 20, mass: 1, useNativeDriver: NATIVE }).start();
    if (reducedMotion) rise.setValue(lift);
  }, [lift, rise, reducedMotion]);

  const drop = (id: number) => setLayers((current) => current.filter((layer) => layer.id !== id));

  return (
    <Animated.View
      style={[styles.stage, { height, transform: [{ translateY: Animated.multiply(rise, -1) }] }]}
      pointerEvents="none"
    >
      {layers.map((layer) => (
        <ArtLayer key={layer.id} layer={layer} height={height} reducedMotion={reducedMotion} onGone={() => drop(layer.id)} />
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(palette.primary, 0.35), opacity: light }]} />
      {/* Dark under the HUD, the subject clear, then a long fall into the night before the thread. */}
      <LinearGradient
        colors={
          veil === 'deep'
            ? [withAlpha(colors.abyss, 0.85), withAlpha(colors.abyss, 0.62), withAlpha(colors.abyss, 0.7), withAlpha(colors.abyss, 0.96)]
            : [
                withAlpha(colors.abyss, 0.75),
                withAlpha(colors.abyss, 0),
                withAlpha(colors.abyss, 0),
                withAlpha(colors.abyss, 0.5),
                withAlpha(colors.abyss, 0.88),
                colors.abyss,
              ]
        }
        locations={veil === 'deep' ? [0, 0.3, 0.7, 1] : [0, 0.2, 0.42, 0.66, 0.85, 1]}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </Animated.View>
  );
}

function ArtLayer({
  layer,
  height,
  reducedMotion,
  onGone,
}: {
  layer: Layer;
  height: number;
  reducedMotion: boolean;
  onGone: () => void;
}) {
  const { colors, palette } = useTheme();
  const [scan] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const [settle] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const [drift] = useState(() => new Animated.Value(0));
  const [exit] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducedMotion) return undefined;
    Animated.parallel([
      Animated.timing(scan, { toValue: 1, duration: SCAN_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: NATIVE }),
      Animated.timing(settle, { toValue: 1, duration: SETTLE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
    ]).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: DRIFT_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(drift, { toValue: 0, duration: DRIFT_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scan, settle, drift, reducedMotion]);

  useEffect(() => {
    if (!layer.leaving) return;
    if (reducedMotion) {
      onGone();
      return;
    }
    Animated.timing(exit, { toValue: 1, duration: EXIT_MS, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start(() => onGone());
    // `onGone` is a fresh closure each render; the exit runs once, when the layer starts leaving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer.leaving]);

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [
            { translateY: exit.interpolate({ inputRange: [0, 1], outputRange: [0, 28] }) },
            { scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] }) },
          ],
        },
      ]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [
              { scale: settle.interpolate({ inputRange: [0, 1], outputRange: [1.14, 1.03] }) },
              { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) },
            ],
          },
        ]}
      >
        <Image source={layer.source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={0} />
      </Animated.View>
      {/* The System's scan: a lit line sweeps down, the night below it not yet uncovered. */}
      <Animated.View
        style={[
          styles.cover,
          { height, backgroundColor: colors.abyss, transform: [{ translateY: scan.interpolate({ inputRange: [0, 1], outputRange: [0, height + 90] }) }] },
        ]}
      >
        <LinearGradient
          colors={[withAlpha(palette.secondary, 0), withAlpha(palette.secondary, 0.28)]}
          style={styles.scanGlow}
        />
        <View style={[styles.scanLine, { backgroundColor: palette.secondary, boxShadow: `0 0 14px 2px ${withAlpha(palette.secondary, 0.9)}` }]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  cover: { position: 'absolute', top: 0, left: 0, right: 0 },
  scanGlow: { position: 'absolute', top: -90, left: 0, right: 0, height: 90 },
  scanLine: { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
});
