import { StyleSheet, View } from 'react-native';

import { homeStage, space } from '../theme/tokens';
import { HolographicGameButton, type HolographicFinish } from './HolographicGameButton';
import type { HoloScheme } from './holoSchemes';

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  finish?: HolographicFinish;
  /** Hero color recipe; gold-set jade by default, like the home button. */
  scheme?: HoloScheme;
}

/** Primary action at the end of scroll content (not a fixed footer). */
export function ActionDock({ label, onPress, disabled, loading, accessibilityLabel, finish, scheme = 'gilded' }: Props) {
  return (
    <View style={styles.dock}>
      <View style={styles.button}>
        <HolographicGameButton
          fullWidth
          tone="active"
          label={label}
          accessibilityLabel={accessibilityLabel ?? label}
          disabled={disabled}
          loading={loading}
          finish={finish}
          scheme={scheme}
          onPress={onPress}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { marginTop: space.lg, paddingBottom: space.sm },
  button: { alignSelf: 'stretch', marginHorizontal: homeStage.button.marginHorizontal },
});
