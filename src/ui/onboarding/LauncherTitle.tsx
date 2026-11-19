import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { BrandLogo } from '../components/BrandLogo';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch, type } from '../theme/tokens';

const t = en.onboarding.launcher;

const LOGO_TRACKING = 6;

/** Game title screen: emblem, wordmark, tagline over the world art, one way in. */
export function LauncherTitle({
  onStart,
  onSignIn,
  onExit,
}: {
  onStart: () => void;
  /** "Continue with an account": restores a save synced from another device. */
  onSignIn?: () => void;
  onExit?: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [intro] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));

  useEffect(() => {
    if (reducedMotion) return;
    Animated.timing(intro, {
      toValue: 1,
      duration: 280,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [intro, reducedMotion]);

  const rise = intro.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });

  return (
    <View style={[styles.root, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg }]}>
      <LinearGradient
        colors={[withAlpha(colors.abyss, 0.85), withAlpha(colors.abyss, 0)]}
        style={[styles.scrim, styles.scrimTop]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0.9)]}
        style={[styles.scrim, styles.scrimBottom]}
        pointerEvents="none"
      />
      {onExit ? (
        <Pressable
          onPress={onExit}
          hitSlop={8}
          style={[styles.exit, { top: insets.top + space.sm }]}
          accessibilityRole="button"
          accessibilityLabel={t.back}
        >
          <MaterialCommunityIcons name="chevron-left" size={26} color={colors.text} />
        </Pressable>
      ) : null}
      <Animated.View style={[styles.brand, { opacity: intro, transform: [{ translateY: rise }] }]}>
        <BrandLogo size={120} />
        <View style={styles.wordmark}>
          {/* Soft shadow band: transparent edges, dark centre, so the wordmark reads over any art. */}
          <LinearGradient
            colors={[
              withAlpha(colors.abyss, 0),
              withAlpha(colors.abyss, 0.55),
              withAlpha(colors.abyss, 0.55),
              withAlpha(colors.abyss, 0),
            ]}
            locations={[0, 0.3, 0.7, 1]}
            style={styles.wordmarkShade}
            pointerEvents="none"
          />
          <Text
            style={[styles.logo, { color: colors.text, textShadowColor: withAlpha(colors.abyss, 0.9) }]}
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {t.logo}
          </Text>
          <Text style={[styles.tagline, { color: colors.text, textShadowColor: withAlpha(colors.abyss, 0.9) }]}>{t.tagline}</Text>
        </View>
      </Animated.View>

      <View style={styles.bottom}>
        <HolographicGameButton label={t.newGame} onPress={onStart} fullWidth tone="active" scheme="deep" />
        {onSignIn ? (
          <Pressable onPress={onSignIn} hitSlop={8} style={styles.signIn} accessibilityRole="button">
            <Text style={[styles.signInLabel, { color: colors.text, textShadowColor: withAlpha(colors.abyss, 0.9) }]}>
              {t.signIn}
            </Text>
          </Pressable>
        ) : null}
        <Text style={[styles.footer, { color: colors.textMuted }]}>{t.footer}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'space-between', paddingHorizontal: space.xl },
  exit: { position: 'absolute', left: space.md, width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  scrim: { position: 'absolute', left: 0, right: 0 },
  scrimTop: { top: 0, height: '45%' },
  scrimBottom: { bottom: 0, height: '40%' },
  brand: { alignItems: 'center', gap: space.sm },
  wordmark: { alignSelf: 'stretch', alignItems: 'center', gap: space.sm },
  wordmarkShade: {
    position: 'absolute',
    left: -space.xl,
    right: -space.xl,
    top: -space.xl,
    bottom: -space.xl,
  },
  logo: {
    fontFamily: font.button,
    fontSize: 46,
    lineHeight: 56,
    letterSpacing: LOGO_TRACKING,
    // Tracking also follows the last letter; this keeps the wordmark optically centred.
    paddingLeft: LOGO_TRACKING,
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
  tagline: {
    fontFamily: font.titleMedium,
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  bottom: { gap: space.lg, alignItems: 'stretch' },
  signIn: { minHeight: touch.min, justifyContent: 'center', alignSelf: 'center', marginTop: -space.sm },
  signInLabel: {
    fontFamily: font.titleMedium,
    fontSize: 19,
    textAlign: 'center',
    textDecorationLine: 'underline',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  footer: { ...type.caption, textAlign: 'center' },
});
