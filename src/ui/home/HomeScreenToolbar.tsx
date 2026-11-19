import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { en } from '../../i18n/en';
import { RoundIconButton } from '../components/RoundIconButton';
import { homeStyles } from './homeStyles';
import { HOME_SYSTEM_VIEW_ENABLED } from './useHomeShellSettings';

interface Props {
  soundOn: boolean;
  onToggleSound: () => void;
  /** True while Home is drawn in the System windows. */
  systemView: boolean;
  onToggleDisplay: () => void;
}

/** Theme, display mode, sound and support, stacked in a column beside the next quest of the day. */
export function HomeScreenToolbar({ soundOn, onToggleSound, systemView, onToggleDisplay }: Props) {
  const router = useRouter();
  return (
    <View style={homeStyles.toolRow} pointerEvents="box-none">
      <RoundIconButton
        icon="image-outline"
        label={en.profile.chooseTheme}
        onPress={() => router.push('/settings/theme')}
        tone="frost"
      />
      {HOME_SYSTEM_VIEW_ENABLED ? (
        <RoundIconButton
          tone="frost"
          icon={systemView ? 'view-dashboard-outline' : 'shield-star-outline'}
          label={systemView ? en.home.display.toClassicA11y : en.home.display.toSystemA11y}
          onPress={onToggleDisplay}
        />
      ) : null}
      <RoundIconButton
        tone="frost"
        icon={soundOn ? 'volume-high' : 'volume-off'}
        label={soundOn ? en.home.sound.muteA11y : en.home.sound.unmuteA11y}
        onPress={onToggleSound}
      />
      <RoundIconButton
        tone="frost"
        icon="headset"
        label={en.support.homeA11y}
        onPress={() => router.push('/support')}
      />
    </View>
  );
}
