import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { profileStripUi } from '../theme/tokens';

interface Props {
  /** 0..1 progress inside the current level. */
  progress: number;
  accessibilityLabel?: string;
}

/** Same neon meter as a quest bar, painted with the active palette. */
function energyGlow(color: string, strong: boolean): string {
  return `0 0 ${strong ? 10 : 7}px ${withAlpha(color, strong ? 0.85 : 0.7)}`;
}

export function LevelXpBar({ progress, accessibilityLabel }: Props) {
  const { palette } = useTheme();
  const clamped = Math.min(1, Math.max(0, progress));
  const energy = palette.secondary;
  const height = profileStripUi.xpBarHeight;
  const radius = height / 2;
  const ready = accessibilityLabel !== undefined;
  const width = `${Math.max(clamped * 100, clamped > 0 ? 4 : 0)}%`;

  return (
    <View
      accessible={ready}
      accessibilityRole={ready ? 'progressbar' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={ready ? { min: 0, max: 100, now: Math.round(clamped * 100) } : undefined}
      style={[styles.meter, { height, maxWidth: profileStripUi.xpBarMaxWidth }]}
    >
      {clamped > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.glowBar,
            {
              width,
              height,
              borderRadius: radius,
              backgroundColor: withAlpha(energy, 0.4),
              boxShadow: energyGlow(energy, clamped >= 1),
            },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.track,
          { height, borderRadius: radius, backgroundColor: withAlpha(palette.secondary, 0.72) },
        ]}
      >
        {clamped > 0 ? (
          <View style={[styles.fill, { width, borderRadius: radius }]}>
            <LinearGradient
              colors={[withAlpha('#FFFFFF', 0.85), energy, energy]}
              locations={[0, 0.4, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  meter: {
    alignSelf: 'flex-start',
    width: '100%',
    justifyContent: 'center',
    overflow: 'visible',
  },
  glowBar: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  track: {
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    overflow: 'hidden',
  },
});
