import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { BrandLogo } from '../../components/BrandLogo';
import { withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';

const NATIVE = Platform.OS !== 'web';

/** Drawn once at this size; the run moves and scales it between its places, never redraws it. */
export const EMBLEM_SIZE = 200;
const LOGO = 116;

/**
 * The System, as the run shows it: the app's emblem in its glow, inside a slowly turning HUD ring.
 * It breathes on its own; the ring spins fast while it `busy` (writing the save); each new
 * `flareKey` makes it react: a soft swell of its glow that settles, never a pop.
 */
export function SystemEmblem({ flareKey, busy, reducedMotion }: { flareKey: number; busy: boolean; reducedMotion: boolean }) {
  const { palette } = useTheme();
  const [breath] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const [flare] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reducedMotion) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(breath, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return undefined;
    spin.setValue(0);
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: busy ? 1600 : 16000, easing: Easing.linear, useNativeDriver: NATIVE }));
    loop.start();
    return () => loop.stop();
  }, [busy, spin, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || flareKey === 0) return;
    flare.setValue(0);
    Animated.timing(flare, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [flareKey, flare, reducedMotion]);

  return (
    <View style={styles.root} pointerEvents="none">
      <Animated.View
        style={[
          styles.aura,
          {
            backgroundColor: withAlpha(palette.primary, 0.2),
            boxShadow: `0 0 90px 40px ${withAlpha(palette.primary, 0.32)}`,
            opacity: Animated.add(
              breath.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] }),
              flare.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0] }),
            ),
            transform: [
              { scale: breath.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) },
              { scale: flare.interpolate({ inputRange: [0, 1], outputRange: [1.18, 1] }) },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [
              { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
              { scale: flare.interpolate({ inputRange: [0, 1], outputRange: [1.05, 1] }) },
            ],
          },
        ]}
      >
        <Svg width={EMBLEM_SIZE} height={EMBLEM_SIZE} viewBox="0 0 200 200">
          <Circle cx={100} cy={100} r={92} stroke={withAlpha(palette.secondary, 0.55)} strokeWidth={1.5} strokeDasharray="3 9" fill="none" />
          <Circle cx={100} cy={100} r={80} stroke={withAlpha(palette.secondary, 0.25)} strokeWidth={1} strokeDasharray="40 22" fill="none" />
        </Svg>
      </Animated.View>
      <Animated.View style={{ transform: [{ scale: flare.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }}>
        <BrandLogo size={LOGO} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: EMBLEM_SIZE, height: EMBLEM_SIZE, alignItems: 'center', justifyContent: 'center' },
  aura: { position: 'absolute', width: LOGO, height: LOGO, borderRadius: LOGO },
});
