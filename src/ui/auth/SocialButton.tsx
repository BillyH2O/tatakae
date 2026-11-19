import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

type Brand = 'google' | 'apple';

interface Props {
  brand: Brand;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** `system`: the onboarding v7 look, a dark glass pill (the stores' dark button style). */
  variant?: 'light' | 'system';
}

/** White pill with the provider's logo, as on the stores' sign-in guidelines. */
export function SocialButton({ brand, label, onPress, disabled, variant = 'light' }: Props) {
  const { colors, palette } = useTheme();
  const system = variant === 'system';
  const look = system
    ? { backgroundColor: withAlpha(colors.night, 0.75), borderWidth: 1, borderColor: withAlpha(palette.secondary, 0.35) }
    : null;
  const logo = brand === 'google' ? '#4285F4' : system ? '#FFFFFF' : '#000000';
  return (
    <Pressable
      onPress={() => {
        playUiEffect('button');
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      style={({ pressed }) => [styles.button, look, (pressed || disabled) && styles.pressed]}
    >
      <MaterialCommunityIcons name={brand} size={22} color={logo} />
      <Text style={[styles.label, system && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

/** "──── or with your email ────" */
export function AuthDivider({ label, tint }: { label: string; /** Rules in this colour (the v7 look). */ tint?: string }) {
  const { colors } = useTheme();
  const rule = { backgroundColor: tint ? withAlpha(tint, 0.35) : withAlpha(colors.text, 0.22) };
  return (
    <View style={styles.divider} accessible={false}>
      <View style={[styles.rule, rule]} />
      <Text style={[styles.dividerText, { color: colors.textMuted }]}>{label}</Text>
      <View style={[styles.rule, rule]} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
  },
  pressed: { opacity: 0.7 },
  label: { fontFamily: font.bodyMedium, fontSize: 17, fontWeight: '600', color: '#111111' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontFamily: font.body, fontSize: 14 },
});
