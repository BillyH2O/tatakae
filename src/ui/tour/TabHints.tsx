import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { TabHintId } from '../../config/appStateKeys';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, tabBarUi, type } from '../theme/tokens';
import { useTabHints, useTutorial } from './useTutorial';

const t = en.tour.hints;

const HINT_FOR_PATH: Record<string, TabHintId> = {
  '/training': 'training',
  '/stats': 'stats',
  '/profile': 'profile',
};

/**
 * One tip the first time each tab is opened, sitting just above the tab bar. It does not block the
 * screen: the player can read it, use the tab, and dismiss it whenever.
 */
export function TabHints() {
  const pathname = usePathname();
  const tutorial = useTutorial();
  const { seen, dismiss } = useTabHints();
  const id = HINT_FOR_PATH[pathname];
  if (!id || !tutorial.loaded || tutorial.pending || !seen || seen.includes(id)) return null;
  return <HintBubble key={id} id={id} onDismiss={() => dismiss(id)} />;
}

function HintBubble({ id, onDismiss }: { id: TabHintId; onDismiss: () => void }) {
  const { colors, palette } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [fade] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const hint = t[id];

  useEffect(() => {
    if (reducedMotion) return;
    // Let the tab finish its own entrance first.
    Animated.timing(fade, { toValue: 1, duration: 220, delay: 350, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [fade, reducedMotion]);

  const barHeight = tabBarUi.minHeight + tabBarUi.paddingTop + Math.max(insets.bottom, tabBarUi.paddingBottomMin);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View
        style={[styles.dialog, { bottom: barHeight + space.md, opacity: fade }]}
        accessibilityLiveRegion="polite"
      >
        <View
          style={[
            styles.box,
            {
              backgroundColor: palette.night,
              borderColor: withAlpha(palette.secondary, 0.75),
              boxShadow: `0 0 18px ${withAlpha(palette.secondary, 0.35)}, 0 10px 30px ${withAlpha(palette.abyss, 0.6)}`,
            },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            {hint.title}
          </Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>{hint.body}</Text>
          <HolographicGameButton
            label={t.gotIt}
            onPress={() => {
              playUiEffect('arrow');
              onDismiss();
            }}
            fullWidth
            height={44}
            tone="active"
            scheme="deep"
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dialog: { position: 'absolute', left: space.lg, right: space.lg },
  box: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: space.sm },
  title: { fontFamily: font.title, fontSize: 22, lineHeight: 26 },
  body: { ...type.body, fontSize: 15, lineHeight: 21, marginBottom: space.xs },
});
