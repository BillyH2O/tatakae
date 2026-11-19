import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PRODUCT } from '../../config/product';
import { xpForFocusedSec } from '../../domain/xp';
import { en, formatDurationCompact } from '../../i18n/en';
import { AppHeaderStrip } from '../components/AppHeader';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/tokens';

const t = en.onboarding.heroGrowth;
/** The strip's screen-time chip: never estimated, so a dash in the demo too. */
const NO_VALUE = '—';

/** Levels the hero passes through, one focus session each. Illustration only. */
const LEVELS = [1, 2, 4, 7, 10, 15, 20] as const;
/** One session: the timer runs out and the XP bar fills. */
const SESSION_MS = 1500;
/** The level-up flash between two sessions. */
const LEVEL_UP_MS = 650;
/** Pause on the last level before the loop starts again. */
const HOLD_MS = 2200;
const TICK_MS = 50;
const ENTRY_MS = SESSION_MS + LEVEL_UP_MS;
const CYCLE_MS = ENTRY_MS * (LEVELS.length - 1) + HOLD_MS;

const useNative = Platform.OS !== 'web';

/** Frame of the hero for a level: the art changes at each third of the climb. */
function frameFor(level: number, frames: number): number {
  if (frames <= 1) return 0;
  const last = LEVELS[LEVELS.length - 1] ?? 1;
  return Math.min(frames - 1, Math.floor(((level - 1) / last) * frames));
}

/**
 * "Every minute of focus is XP", played as a game: a session runs, the real profile strip fills its
 * XP bar and counts the focus, LEVEL UP, and the hero art steps up (zoom, glow, next outfit when
 * several frames are given).
 */
export function HeroGrowth({
  frames,
  reducedMotion,
  veil,
  veilStops,
}: {
  frames: readonly [ImageSource, ...ImageSource[]];
  reducedMotion: boolean;
  /** Fade drawn over the art and under the HUD, so the text below stays readable. */
  veil: readonly [string, string, ...string[]];
  veilStops: readonly [number, number, ...number[]];
}) {
  const { colors, palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [elapsed, setElapsed] = useState(reducedMotion ? CYCLE_MS - 1 : 0);
  const [flash] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reducedMotion) return;
    const id = setInterval(() => setElapsed((value) => (value + TICK_MS) % CYCLE_MS), TICK_MS);
    return () => clearInterval(id);
  }, [reducedMotion]);

  const entry = Math.min(LEVELS.length - 1, Math.floor(elapsed / ENTRY_MS));
  const holding = entry >= LEVELS.length - 1;
  const inEntry = holding ? 0 : elapsed - entry * ENTRY_MS;
  const sessionDone = holding || inEntry >= SESSION_MS;
  const level = holding ? (LEVELS[LEVELS.length - 1] ?? 1) : (LEVELS[sessionDone ? entry + 1 : entry] ?? 1);
  const xp = holding ? 1 : sessionDone ? 1 : inEntry / SESSION_MS;
  const sessionMin = PRODUCT.timer.focusPresetsMin[1] ?? 30;
  // Focus of the sessions behind the hero, plus the one running.
  const sessionsDone = holding ? LEVELS.length - 1 : entry + (sessionDone ? 1 : 0);
  const focusedMin = Math.floor((sessionsDone + (sessionDone ? 0 : xp)) * sessionMin);
  const frame = frameFor(level, frames.length);
  const levelIndex = LEVELS.indexOf(level as (typeof LEVELS)[number]);

  // Flash and grow on each level up.
  useEffect(() => {
    if (reducedMotion) {
      scale.setValue(1.06);
      return;
    }
    if (level === LEVELS[0]) {
      scale.setValue(1);
      flash.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.sequence([
        Animated.timing(flash, { toValue: 1, duration: 120, useNativeDriver: useNative }),
        Animated.timing(flash, { toValue: 0, duration: 480, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
      ]),
      Animated.spring(scale, {
        toValue: 1 + 0.012 * Math.max(0, levelIndex),
        friction: 5,
        tension: 120,
        useNativeDriver: useNative,
      }),
    ]).start();
  }, [level, levelIndex, flash, scale, reducedMotion]);

  const showLevelUp = !reducedMotion && sessionDone && !holding;

  return (
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={t.a11y}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale }] }]}>
        <Image source={frames[frame]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={reducedMotion ? 0 : 600} />
      </Animated.View>
      {/* Aura behind the hero, stronger as the levels climb. */}
      <View
        pointerEvents="none"
        style={[
          styles.aura,
          {
            backgroundColor: withAlpha(palette.secondary, 0.06 + 0.02 * Math.max(0, levelIndex)),
            boxShadow: `0 0 120px 60px ${withAlpha(palette.secondary, 0.08 + 0.03 * Math.max(0, levelIndex))}`,
          },
        ]}
      />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.secondary, opacity: Animated.multiply(flash, 0.28) }]} />
      <LinearGradient colors={veil} locations={veilStops} style={StyleSheet.absoluteFill} pointerEvents="none" />

      <View style={[styles.hud, { top: insets.top + 64 }]} pointerEvents="none">
        <LinearGradient
          colors={[withAlpha(colors.abyss, 0.82), withAlpha(colors.night, 0.7)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hudPanel, { borderColor: withAlpha(palette.secondary, 0.55) }]}
        >
          {/* The real profile strip of every screen, fed by the loop. */}
          <AppHeaderStrip
            name={en.header.defaultName}
            avatarUri={null}
            level={level}
            levelProgress={xp}
            focus={formatDurationCompact(focusedMin * 60)}
            screen={NO_VALUE}
            crystals="0"
          />
          <Text style={[styles.hudCaption, { color: palette.secondary }]}>
            {showLevelUp ? `✨ ${t.levelUp}` : t.xp(xpForFocusedSec(sessionMin * 60))}
          </Text>
        </LinearGradient>
      </View>

      {showLevelUp ? (
        <Animated.Text
          pointerEvents="none"
          style={[
            styles.levelUp,
            {
              color: palette.secondary,
              textShadowColor: withAlpha(palette.secondary, 0.9),
              opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }),
            },
          ]}
        >
          {t.level(level)}
        </Animated.Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  aura: { position: 'absolute', top: '30%', alignSelf: 'center', width: 160, height: 160, borderRadius: 80 },
  hud: { position: 'absolute', left: space.md, right: space.md },
  hudPanel: {
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  hudCaption: { fontFamily: font.bodyMedium, fontSize: 12, textAlign: 'center' },
  levelUp: {
    position: 'absolute',
    top: '40%',
    alignSelf: 'center',
    fontFamily: font.button,
    fontSize: 40,
    letterSpacing: 4,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
});
