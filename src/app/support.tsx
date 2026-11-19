import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useSingleFlight } from '../hooks/useSingleFlight';
import { en } from '../i18n/en';
import { SUPPORT_MESSAGE, SupportError, sendSupportMessage } from '../services/supportService';
import { AppTextInput } from '../ui/components/AppTextInput';
import { Button } from '../ui/components/Button';
import { FeatureScreenHeader } from '../ui/components/FeatureScreenHeader';
import { LegalLinks } from '../ui/components/LegalLinks';
import { Panel } from '../ui/components/Panel';
import { useTheme } from '../ui/theme/ThemeProvider';
import { panelAlpha, space, type } from '../ui/theme/tokens';

const t = en.support;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Leave a message to support; the cloud API mails it to the support address. */
export default function SupportScreen() {
  const { colors } = useTheme();
  const [message, setMessage] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, run] = useSingleFlight();

  const submit = () =>
    run(async () => {
      setError(null);
      if (message.trim().length < SUPPORT_MESSAGE.min) return setError(t.errors.short);
      if (replyTo.trim() && !EMAIL.test(replyTo.trim())) return setError(t.errors.email);
      try {
        await sendSupportMessage(message, replyTo);
        setMessage('');
        setSent(true);
      } catch (err) {
        setError(t.errors[err instanceof SupportError ? err.code : 'unavailable']);
      }
    });

  const inputStyle = [styles.input, { color: colors.text, borderColor: colors.border }];
  const label = [styles.label, { color: colors.textMuted }];

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <FeatureScreenHeader title={t.title} subtitle={t.subtitle} showBack />
        <Panel alpha={panelAlpha.solid} style={styles.panel}>
          <Text style={label}>{t.message}</Text>
          <AppTextInput
            value={message}
            onChangeText={(text) => {
              setMessage(text);
              setError(null);
            }}
            style={[inputStyle, styles.multiline]}
            multiline
            autoFocus
            maxLength={SUPPORT_MESSAGE.max}
            placeholder={t.messagePlaceholder}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={t.message}
          />

          <Text style={label}>{t.replyTo}</Text>
          <AppTextInput
            value={replyTo}
            onChangeText={(text) => {
              setReplyTo(text);
              setError(null);
            }}
            style={inputStyle}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            maxLength={254}
            placeholder="you@example.com"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={t.replyTo}
          />

          {error ? <Text style={[styles.label, { color: colors.danger }]}>{error}</Text> : null}
          <Button label={busy ? t.sending : t.send} icon="send-outline" loading={busy} onPress={() => void submit()} />
          <LegalLinks prompt={en.legal.supportPrompt} disabled={busy} />
        </Panel>
      </ScrollView>
      <Modal visible={sent} transparent animationType="fade" onRequestClose={() => setSent(false)}>
        <View style={styles.backdrop}>
          <Panel alpha={panelAlpha.solid} style={styles.popup}>
            <Text style={[type.h2, { color: colors.text }]}>{t.sentTitle}</Text>
            <Text style={[type.body, { color: colors.textMuted }]}>{t.sentBody}</Text>
            <Button label={en.common.done} onPress={() => setSent(false)} />
          </Panel>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.md },
  panel: { gap: space.md },
  label: { ...type.label },
  input: { ...type.body, borderWidth: 1, borderRadius: 6, padding: space.md, minHeight: 44 },
  backdrop: { flex: 1, justifyContent: 'center', padding: space.lg, backgroundColor: 'rgba(0,0,0,0.6)' },
  popup: { gap: space.md },
  multiline: { minHeight: 160, textAlignVertical: 'top' },
});
