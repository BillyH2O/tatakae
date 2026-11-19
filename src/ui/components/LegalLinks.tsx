import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LegalDoc } from '../../config/legal';
import { en } from '../../i18n/en';
import { openLegalDoc } from '../../services/legalLinks';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

const t = en.legal;

/**
 * "Privacy Policy · Terms of Use" under a purchase or sign-up button (App Store 3.1.2, GDPR art. 13).
 * `prompt` adds a line above, e.g. "By creating an account you accept…".
 */
export function LegalLinks({ prompt, disabled }: { prompt?: string; disabled?: boolean }) {
  const { colors } = useTheme();
  const link = (doc: LegalDoc, label: string) => (
    <Pressable onPress={() => void openLegalDoc(doc)} disabled={disabled} hitSlop={8} accessibilityRole="link">
      <Text style={[styles.link, { color: colors.textMuted }]}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={styles.root}>
      {prompt ? <Text style={[styles.prompt, { color: colors.textFaint }]}>{prompt}</Text> : null}
      <View style={styles.row}>
        {link('terms', t.terms)}
        <Text style={[styles.dot, { color: colors.textFaint }]}>·</Text>
        {link('privacy', t.privacy)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  prompt: { ...type.caption, textAlign: 'center' },
  link: { ...type.caption, textDecorationLine: 'underline' },
  dot: { ...type.caption },
});
