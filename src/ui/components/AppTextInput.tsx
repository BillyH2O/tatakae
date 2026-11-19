import { useId, type ComponentPropsWithRef } from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { border, space, touch, type } from '../theme/tokens';

type Props = ComponentPropsWithRef<typeof TextInput>;

/**
 * TextInput with a "Done" bar above the iOS keyboard. The number pad and multiline fields have no
 * return key there, so without it the keyboard could not be closed. Android has its own back key.
 * Each field gets its own bar: under the new architecture one bar binds to a single input.
 */
export function AppTextInput({ inputAccessoryViewID, ...props }: Props) {
  const barId = `kbd-done-${useId()}`;
  if (Platform.OS !== 'ios' || inputAccessoryViewID) {
    return <TextInput inputAccessoryViewID={inputAccessoryViewID} {...props} />;
  }
  return (
    <>
      <TextInput inputAccessoryViewID={barId} {...props} />
      <KeyboardDoneBar nativeID={barId} />
    </>
  );
}

function KeyboardDoneBar({ nativeID }: { nativeID: string }) {
  const { colors } = useTheme();
  return (
    <InputAccessoryView nativeID={nativeID}>
      <View style={[styles.bar, { backgroundColor: colors.nightRaised, borderTopColor: colors.cellBorder }]}>
        <Pressable
          onPress={() => Keyboard.dismiss()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={en.common.done}
          style={styles.button}
        >
          <Text style={[styles.label, { color: colors.text }]}>{en.common.done}</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: border.thin,
    paddingHorizontal: space.md,
  },
  button: { minHeight: touch.min, justifyContent: 'center', paddingHorizontal: space.sm },
  label: { ...type.h2, fontSize: 16 },
});
