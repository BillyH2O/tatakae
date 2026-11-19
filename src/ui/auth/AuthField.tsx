import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ComponentRef, type Ref, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { en } from '../../i18n/en';
import { AppTextInput } from '../components/AppTextInput';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch, type } from '../theme/tokens';

/** What a ref on `AuthField` points at (for `focus()`). */
export type AuthInput = ComponentRef<typeof TextInput>;

export type AuthFieldKind = 'name' | 'email' | 'password' | 'newPassword' | 'code';

interface Props {
  ref?: Ref<AuthInput>;
  kind: AuthFieldKind;
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  /** Shown in red under the box; replaces the hint. */
  error?: string | null;
  hint?: string;
  autoFocus?: boolean;
  editable?: boolean;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  /** `system`: the onboarding v7 look, a dark tile that lights up in the realm's colour. */
  variant?: 'box' | 'system';
}

/** Keyboard, autofill and password-manager hints per field. */
function inputPropsFor(kind: AuthFieldKind): TextInputProps {
  switch (kind) {
    case 'name':
      return { autoComplete: 'name', textContentType: 'name', autoCapitalize: 'words', maxLength: 60 };
    case 'email':
      return {
        autoComplete: 'email',
        textContentType: 'emailAddress',
        keyboardType: 'email-address',
        autoCapitalize: 'none',
        autoCorrect: false,
        maxLength: 254,
      };
    case 'password':
      return { autoComplete: 'current-password', textContentType: 'password', autoCapitalize: 'none', autoCorrect: false };
    case 'newPassword':
      return {
        autoComplete: 'new-password',
        textContentType: 'newPassword',
        autoCapitalize: 'none',
        autoCorrect: false,
        passwordRules: `minlength: ${PRODUCT.auth.passwordMinLength};`,
      };
    case 'code':
      return {
        autoComplete: Platform.OS === 'android' ? 'sms-otp' : 'one-time-code',
        textContentType: 'oneTimeCode',
        keyboardType: 'number-pad',
        // No maxLength: a pasted "123 456" must reach the screen, which keeps the digits.
      };
  }
}

/**
 * A labelled, boxed field: a visible rounded box the whole of which is a tap target (a tap anywhere
 * on it opens the keyboard), the border lights up while typing and turns red on an error. Password
 * fields get a show/hide toggle.
 */
export function AuthField({
  ref,
  kind,
  label,
  value,
  onChangeText,
  error,
  hint,
  autoFocus,
  editable = true,
  returnKeyType,
  onSubmitEditing,
  variant = 'box',
}: Props) {
  const { colors, palette } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const input = useRef<AuthInput | null>(null);
  const secret = kind === 'password' || kind === 'newPassword';
  const system = variant === 'system';
  const borderColor = error
    ? colors.danger
    : focused
      ? palette.secondary
      : system
        ? withAlpha(palette.secondary, 0.3)
        : withAlpha(colors.text, 0.28);
  const boxLook = system
    ? {
        backgroundColor: withAlpha(colors.night, focused ? 0.85 : 0.7),
        borderColor,
        boxShadow: focused && !error ? `0 0 14px ${withAlpha(palette.secondary, 0.4)}` : 'none',
      }
    : { backgroundColor: withAlpha(colors.text, focused ? 0.1 : 0.06), borderColor };

  const setInput = (node: AuthInput | null) => {
    input.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) (ref as { current: AuthInput | null }).current = node;
  };

  const shared = {
    ...inputPropsFor(kind),
    style: [styles.input, kind === 'code' && styles.code, { color: editable ? colors.text : colors.textMuted }],
    value,
    onChangeText,
    secureTextEntry: secret && !revealed,
    editable,
    autoFocus,
    returnKeyType,
    submitBehavior: returnKeyType === 'next' ? ('submit' as const) : undefined,
    onSubmitEditing,
    placeholder: kind === 'code' ? '•'.repeat(PRODUCT.auth.codeLength) : undefined,
    placeholderTextColor: colors.textFaint,
    selectionColor: palette.secondary,
    cursorColor: palette.secondary,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    accessibilityLabel: label,
    accessibilityHint: error ?? hint,
  };

  return (
    <View style={styles.field}>
      <Text style={[styles.label, system && styles.labelSystem, { color: focused ? (system ? palette.secondary : colors.text) : colors.textMuted }]}>
        {system ? label.toUpperCase() : label}
      </Text>
      <Pressable
        onPress={() => input.current?.focus()}
        accessible={false}
        style={[
          styles.box,
          boxLook,
          (focused || error) && styles.boxStrong,
        ]}
      >
        {/* The code field has no return key on iOS: it keeps the "Done" bar. The others use the plain input. */}
        {kind === 'code' ? <AppTextInput ref={setInput} {...shared} /> : <TextInput ref={setInput} {...shared} />}
        {secret ? (
          <Pressable
            onPress={() => setRevealed((on) => !on)}
            hitSlop={8}
            style={styles.eye}
            accessibilityRole="button"
            accessibilityLabel={revealed ? en.auth.hidePassword : en.auth.showPassword}
          >
            <MaterialCommunityIcons name={revealed ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </Pressable>
      {error ? (
        <Text style={[styles.message, { color: colors.danger }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.message, { color: colors.textFaint }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs },
  label: { ...type.label },
  labelSystem: { fontFamily: font.button, fontSize: 12, letterSpacing: 1.6 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    paddingLeft: space.md,
    paddingRight: space.xs,
  },
  boxStrong: { borderWidth: 2, paddingLeft: space.md - 1, paddingRight: space.xs - 1 },
  input: {
    flex: 1,
    fontFamily: font.bodyMedium,
    fontSize: 18,
    lineHeight: 24,
    minHeight: 54,
    paddingVertical: space.sm,
    outlineWidth: 0,
  },
  // Lining figures: the serif's old-style digits drop below the line and read badly in a code.
  code: { fontFamily: font.bodyMedium, fontSize: 28, lineHeight: 34, letterSpacing: 10 },
  eye: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
  message: { ...type.caption },
});
