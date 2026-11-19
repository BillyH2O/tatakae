import { LinearGradient } from 'expo-linear-gradient';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useBreath } from '../../components/glowMotion';
import { withAlpha } from '../../theme/color';
import { font } from '../../theme/fonts';
import { useTheme } from '../../theme/ThemeProvider';
import { space, type } from '../../theme/tokens';

const BREATH_MS = 7000;

/**
 * Plain night behind a feature screen: the realm's darkest tone, a halo behind the headline and a
 * fainter one behind the demo, breathing slowly. No illustration, so the component is the subject.
 */
export function FeatureBackdrop({ reducedMotion }: { reducedMotion: boolean }) {
  const { colors, palette } = useTheme();
  const breath = useBreath(BREATH_MS, reducedMotion);
  const opacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.abyss }]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="featureHaloTop" cx="50%" cy="14%" rx="75%" ry="32%">
              <Stop offset="0" stopColor={palette.primary} stopOpacity={0.3} />
              <Stop offset="1" stopColor={palette.primary} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="featureHaloFrame" cx="50%" cy="58%" rx="70%" ry="40%">
              <Stop offset="0" stopColor={palette.primary} stopOpacity={0.12} />
              <Stop offset="1" stopColor={palette.primary} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#featureHaloTop)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#featureHaloFrame)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Shade behind a feature headline, so it reads over any art: dark from the very top of the screen
 * (under the progress bar too, with no edge where the scroll view starts), fading out under the line.
 */
export function FeatureHeadlineShade({ bottom }: { /** Where the headline ends, from the top of the screen. */ bottom: number }) {
  const { colors } = useTheme();
  const fade = 48;
  return (
    <LinearGradient
      colors={[withAlpha(colors.abyss, 0.55), withAlpha(colors.abyss, 0.55), withAlpha(colors.abyss, 0)]}
      locations={[0, bottom / (bottom + fade), 1]}
      style={[styles.shade, { height: bottom + fade }]}
      pointerEvents="none"
    />
  );
}

export interface FeatureTitle {
  before?: string;
  strong: string;
  after?: string;
}

/**
 * Centred headline with one glowing strong part, and a short line under it. Its shade is drawn by
 * `FeatureHeadlineShade`, behind the whole page, so it can start at the top edge.
 */
export function FeatureHeadline({ title, line }: { title: FeatureTitle; line: string }) {
  const { colors, palette } = useTheme();
  return (
    <View style={styles.headline}>
      <Text style={[styles.title, { color: withAlpha(colors.text, 0.88) }]} accessibilityRole="header">
        {title.before ?? ''}
        <Text style={[styles.strong, { color: colors.text, textShadowColor: withAlpha(palette.primaryBright, 0.85) }]}>
          {title.strong}
        </Text>
        {title.after ?? ''}
      </Text>
      <Text style={[styles.line, { color: colors.textMuted, textShadowColor: withAlpha(colors.abyss, 0.9) }]}>{line}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headline: { gap: space.sm, alignItems: 'center', paddingHorizontal: space.sm },
  shade: { position: 'absolute', top: 0, left: 0, right: 0 },
  title: { fontFamily: font.titleMedium, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  strong: {
    fontFamily: font.title,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 14,
  },
  line: {
    ...type.body,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
});
