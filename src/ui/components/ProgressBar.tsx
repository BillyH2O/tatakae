import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';

/** Rounded horizontal bar, `progress` in 0..1. Decorative: the value is always also given as text. */
export function ProgressBar({
  progress,
  height = 8,
  color,
}: {
  progress: number;
  height?: number;
  /** Flat fill. Omit to keep the default blue gradient. */
  color?: string;
}) {
  const { palette, colors: theme } = useTheme();
  const clamped = Math.min(1, Math.max(0, progress));
  const radius = height / 2;
  const width = `${Math.max(clamped * 100, 4)}%`;
  return (
    <View
      style={[styles.track, { height, borderRadius: radius, backgroundColor: theme.track }]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      {clamped > 0 && color ? <View style={[styles.fillFlat, { width, borderRadius: radius, backgroundColor: color }]} /> : null}
      {clamped > 0 && !color ? (
        <LinearGradient
          colors={[palette.primary, palette.primaryBright]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.fill, { width, borderRadius: radius, boxShadow: `0 0 6px ${withAlpha(palette.primaryBright, 0.55)}` }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden' },
  fill: { height: '100%' },
  fillFlat: { height: '100%' },
});
