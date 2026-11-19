import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { en } from '../../i18n/en';
import { playPressHaptic } from '../../services/feedback';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

const t = en.onboarding.vow;

/** How long the seal must be held. Visual timing only. */
const HOLD_MS = 1400;
const SIZE = 104;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * R;

/**
 * Press-and-hold seal for the oath (Life Reset's fingerprint commitment, as a wax seal).
 * The ring fills while held and drains when released early. Screen readers activate it directly.
 */
export function HoldSeal({ sealed, onSeal }: { sealed: boolean; onSeal: () => void }) {
  const { colors, palette } = useTheme();
  const [progress] = useState(() => new Animated.Value(sealed ? 1 : 0));
  // Mirrors the animation for the SVG ring: an animated SVG node leaks RN-only props to the DOM on web.
  const [fill, setFill] = useState(sealed ? 1 : 0);
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const value = useRef(sealed ? 1 : 0);

  useEffect(() => {
    const id = progress.addListener((state) => {
      value.current = state.value;
      setFill(state.value);
    });
    return () => progress.removeListener(id);
  }, [progress]);

  const begin = () => {
    if (sealed) return;
    playPressHaptic();
    running.current?.stop();
    running.current = Animated.timing(progress, {
      toValue: 1,
      duration: HOLD_MS * (1 - value.current),
      easing: Easing.linear,
      useNativeDriver: false,
    });
    running.current.start(({ finished }) => {
      if (finished) onSeal();
    });
  };

  const release = () => {
    if (sealed) return;
    running.current?.stop();
    running.current = Animated.timing(progress, {
      toValue: 0,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    });
    running.current.start();
  };

  const offset = CIRCUMFERENCE * (1 - (sealed ? 1 : fill));
  const ink = sealed ? palette.secondary : colors.text;

  return (
    <View style={styles.wrap}>
      <Pressable
        onPressIn={begin}
        onPressOut={release}
        accessibilityRole="button"
        accessibilityLabel={sealed ? t.sealed : t.hold}
        accessibilityHint={t.a11yHint}
        aria-disabled={sealed}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => {
          if (!sealed) onSeal();
        }}
        style={[
          styles.seal,
          {
            backgroundColor: withAlpha(sealed ? palette.secondary : colors.night, sealed ? 0.22 : 0.55),
            boxShadow: `0 0 ${sealed ? 28 : 16}px ${withAlpha(palette.secondary, sealed ? 0.6 : 0.3)}`,
          },
        ]}
      >
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={withAlpha(colors.text, 0.22)} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={palette.secondary}
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <MaterialCommunityIcons name={sealed ? 'check-decagram' : 'fingerprint'} size={48} color={ink} />
      </Pressable>
      <Text style={[styles.label, { color: sealed ? palette.secondary : colors.textMuted }]}>{sealed ? t.sealed : t.hold}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.sm, marginTop: space.sm },
  seal: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: font.button, fontSize: 14, letterSpacing: 2 },
});
