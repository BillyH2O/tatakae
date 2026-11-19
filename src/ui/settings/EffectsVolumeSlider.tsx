import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Slider from '@react-native-community/slider';
import { StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { useDefaultAmbience } from '../audio/useDefaultAmbience';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

function volumeLabel(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

/** Volume of the UI sound effects, placed under the on/off toggle; plays a sample on release. */
export function EffectsVolumeSlider() {
  const { colors } = useTheme();
  const { ready, effectsOn, effectsVolume, setEffectsVolume } = useDefaultAmbience();

  if (!ready) return null;

  return (
    <View
      style={[styles.body, !effectsOn && styles.disabled]}
      accessibilityLabel={en.settings.effectsVolumeA11y(volumeLabel(effectsVolume))}
    >
      <MaterialCommunityIcons name="volume-low" size={18} color={colors.textMuted} />
      <Slider
        style={styles.slider}
        minimumValue={0}
        maximumValue={1}
        step={0.05}
        value={effectsVolume}
        disabled={!effectsOn}
        onValueChange={setEffectsVolume}
        onSlidingComplete={(next) => {
          setEffectsVolume(next);
          playUiEffect('button');
        }}
        minimumTrackTintColor={colors.borderStrong}
        maximumTrackTintColor={withAlpha(colors.border, 0.55)}
        thumbTintColor={colors.text}
      />
      <Text style={[styles.value, { color: colors.textMuted }]}>{volumeLabel(effectsVolume)}</Text>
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
