import { useEffect, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { en } from '../../i18n/en';
import {
  onboardingMusicOn,
  setOnboardingMusicOn,
  startOnboardingAmbience,
  stopOnboardingAmbience,
  subscribeOnboardingMusic,
} from '../audio/playOnboardingSound';
import { RoundIconButton } from '../components/RoundIconButton';
import { homeStage, space } from '../theme/tokens';

/**
 * The run's music: the server-room hum under every page, and the Home screen's sound button
 * (same look) to turn it on or off. It only touches the hum, never the app's own soundtrack.
 */
export function OnboardingMusic() {
  const insets = useSafeAreaInsets();
  const soundOn = useSyncExternalStore(subscribeOnboardingMusic, onboardingMusicOn, () => true);

  useEffect(() => {
    if (!soundOn) return undefined;
    startOnboardingAmbience();
    return stopOnboardingAmbience;
  }, [soundOn]);

  return (
    <View style={[styles.slot, { bottom: insets.bottom + space.lg + homeStage.button.height + space.md }]} pointerEvents="box-none">
      <RoundIconButton
        tone="frost"
        icon={soundOn ? 'volume-high' : 'volume-off'}
        label={soundOn ? en.home.sound.muteA11y : en.home.sound.unmuteA11y}
        onPress={() => setOnboardingMusicOn(!soundOn)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', right: space.md, zIndex: 5 },
});
