import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ComponentProps, useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import { en } from '../../../i18n/en';
import { getBlockerProvider } from '../../../services/blockerService';
import { withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space, type } from '../../theme/tokens';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const t = en.onboarding.features.focus;

/** Generic kinds of apps, never a brand: the player picks the real ones in the app. */
const APP_ICONS: readonly IconName[] = ['account-group', 'play-box-multiple', 'gamepad-variant', 'forum', 'music-note'];
const APP_TILE = 44;
const UNLOCK_MS = 220;

/** 0 → 1 with a spring when the apps lock, a quick fade back to 0 when they open. */
function useLockMotion(locked: boolean, reducedMotion: boolean): Animated.Value {
  const [value] = useState(() => new Animated.Value(locked ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) {
      value.setValue(locked ? 1 : 0);
      return undefined;
    }
    const useNativeDriver = Platform.OS !== 'web';
    const motion = locked
      ? Animated.spring(value, { toValue: 1, friction: 6, tension: 140, useNativeDriver })
      : Animated.timing(value, { toValue: 0, duration: UNLOCK_MS, useNativeDriver });
    motion.start();
    return () => motion.stop();
  }, [locked, reducedMotion, value]);
  return value;
}

/** Whether this build can really block apps; null while asking. */
export function useBlockingAvailable(): boolean | null {
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    getBlockerProvider()
      .getCapabilities()
      .then(
        (capabilities) => {
          if (live) setAvailable(capabilities.available);
        },
        () => {
          if (live) setAvailable(false);
        },
      );
    return () => {
      live = false;
    };
  }, []);
  return available;
}

/**
 * The apps that pull you away, under the Focus dial: dimmed with a padlock while the session
 * runs, open again once it is won. It never claims a block the build cannot do: on such a build
 * the row is simply left out (no "not available" caveat on a page meant to sell the promise), and
 * the page's headline speaks of XP instead (`useBlockingAvailable`).
 */
export function LockedApps({ locked, reducedMotion, always = false }: { locked: boolean; reducedMotion: boolean; /** Shown even on a build that cannot lock (the System's tour tells the story). */ always?: boolean }) {
  const { colors, palette } = useTheme();
  const available = useBlockingAvailable();
  const lock = useLockMotion(locked, reducedMotion);
  const dim = lock.interpolate({ inputRange: [0, 1], outputRange: [1, 0.32] });
  const lockScale = lock.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });

  if (available === false && !always) return null;

  return (
    <View style={styles.root}>
      <View style={styles.caption} accessibilityLiveRegion="polite">
        <MaterialCommunityIcons name={locked ? 'lock' : 'lock-open-variant'} size={14} color={locked ? palette.secondary : colors.textMuted} />
        <Text style={[styles.captionText, { color: locked ? colors.text : colors.textMuted }]}>
          {locked ? t.appsLocked : t.appsOpen}
        </Text>
      </View>
      <View style={styles.apps} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {APP_ICONS.map((icon) => (
          <View
            key={icon}
            style={[styles.tile, { backgroundColor: withAlpha(colors.text, 0.07), borderColor: withAlpha(colors.text, 0.14) }]}
          >
            <Animated.View style={{ opacity: dim }}>
              <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
            </Animated.View>
            <Animated.View
              style={[
                styles.lock,
                { backgroundColor: palette.secondary, borderColor: colors.abyss, opacity: lock, transform: [{ scale: lockScale }] },
              ]}
            >
              <MaterialCommunityIcons name="lock" size={11} color={colors.abyss} />
            </Animated.View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: space.sm },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  captionText: { ...type.caption, fontFamily: rpgFont.hudMedium },
  apps: { flexDirection: 'row', gap: space.md },
  tile: {
    width: APP_TILE,
    height: APP_TILE,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lock: {
    position: 'absolute',
    right: -5,
    bottom: -5,
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
