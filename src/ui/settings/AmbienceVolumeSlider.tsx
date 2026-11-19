import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Slider from '@react-native-community/slider';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { parseAmbienceVolume, syncAmbientPlayback } from '../../services/ambientPlayback';
import { useDefaultAmbience } from '../audio/useDefaultAmbience';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

function volumeLabel(fraction: number): string {
  return `${Math.round(parseAmbienceVolume(fraction) * 100)}%`;
}

/** Music volume, placed under the sounds toggle. */
export function AmbienceVolumeSlider({ soundOn }: { soundOn: boolean }) {
  const { colors } = useTheme();
  const { ready, ambienceId, volume, setVolume } = useDefaultAmbience();
  const [previewing, setPreviewing] = useState(false);

  const syncPreview = useCallback(
    (nextVolume: number, playing: boolean) => {
      if (!ready) return;
      void syncAmbientPlayback({
        playing,
        ambienceId,
        volume: nextVolume,
      });
    },
    [ambienceId, ready],
  );

  if (!ready) return null;

  return (
    <View
      style={[styles.body, !soundOn && styles.disabled]}
      accessibilityLabel={en.settings.ambientVolumeA11y(volumeLabel(volume))}
    >
      <MaterialCommunityIcons name="volume-low" size={18} color={colors.textMuted} />
      <Slider
        style={styles.slider}
        minimumValue={0}
        maximumValue={1}
        step={0.05}
        value={volume}
        disabled={!soundOn}
        onSlidingStart={() => {
          setPreviewing(true);
          syncPreview(volume, true);
        }}
        onValueChange={(next) => {
          setVolume(next);
          if (previewing) syncPreview(next, next > 0);
        }}
        onSlidingComplete={(next) => {
          setPreviewing(false);
          void syncAmbientPlayback({
            playing: true,
            ambienceId,
            volume: parseAmbienceVolume(next),
          });
        }}
        minimumTrackTintColor={colors.borderStrong}
        maximumTrackTintColor={withAlpha(colors.border, 0.55)}
        thumbTintColor={colors.text}
      />
      <Text style={[styles.value, { color: colors.textMuted }]}>{volumeLabel(volume)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  disabled: { opacity: 0.45 },
  value: { ...type.caption, minWidth: 40, textAlign: 'right' },
  slider: { flex: 1, height: 32 },
});
