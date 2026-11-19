import { StyleSheet, View } from 'react-native';

import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { border, space } from '../theme/tokens';
import { HolographicGameButton } from './HolographicGameButton';

/**
 * Save bar of an edit form, fixed under the scroll view. The header scrolls away with the content,
 * so Save lives here, where the eye lands after the last field; the header keeps Cancel only.
 * Place it after the ScrollView, inside the screen's KeyboardAvoidingView, so it rises with the keyboard.
 */
export function EditSaveDock({
  onSave,
  disabled,
  loading,
  label = en.settings.save,
}: {
  onSave: () => void;
  disabled?: boolean;
  loading?: boolean;
  label?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.dock, { backgroundColor: colors.bg, borderTopColor: colors.border }]}>
      {/* Same green CTA as Resume in the Pomodoro pause menu. */}
      <HolographicGameButton
        fullWidth
        tone="active"
        label={label}
        disabled={disabled}
        loading={loading}
        onPress={onSave}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { paddingHorizontal: space.md, paddingVertical: space.sm, borderTopWidth: border.thin },
});
