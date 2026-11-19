import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { PALETTES, type ThemeId } from '../theme/palettes';
import { themeWallpaper } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import { radius } from '../theme/tokens';

const ICON: Record<ThemeId, ComponentProps<typeof MaterialCommunityIcons>['name']> = {
  kingdom: 'castle',
  azure: 'waves',
  frost: 'snowflake',
  emerald: 'leaf',
  crimson: 'fire',
  ocean: 'waves-arrow-up',
  nebula: 'star-four-points',
  obsidianJade: 'diamond-stone',
  ancientForest: 'pine-tree',
  mana: 'auto-fix',
  sakura: 'flower',
  onyx: 'diamond',
  blackhole: 'circle-double',
  desert: 'weather-sunny',
  gildedTide: 'shield-sun',
  runeSteel: 'sword-cross',
  hologram: 'cube-scan',
};

/** Same right-edge preview as a settings theme row. */
export function ArtThumbnail({ source }: { source: ComponentProps<typeof Image>['source'] }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.frame, { borderColor: colors.border }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Image source={source} style={styles.art} contentFit="cover" />
    </View>
  );
}

/** Small preview tile for theme rows in settings. */
export function ThemeThumbnail({ themeId }: { themeId: ThemeId }) {
  const { colors } = useTheme();
  const image = themeWallpaper[themeId];
  if (image) return <ArtThumbnail source={image} />;

  const palette = PALETTES[themeId];
  return (
    <View style={[styles.frame, { borderColor: colors.border }]}>
      <View style={[styles.art, styles.fallback, { backgroundColor: palette.night }]}>
        <MaterialCommunityIcons name={ICON[themeId]} size={14} color={palette.secondary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 44,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  art: { width: '100%', height: '100%' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
});
