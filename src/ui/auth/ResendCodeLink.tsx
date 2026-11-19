import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { type } from '../theme/tokens';
import { AuthLink } from './AuthScene';
import { useResendCooldown } from './useResendCooldown';

interface Props {
  /** When the current code was sent (by the previous page), or null if none was sent yet. */
  sentAt: number | null;
  send: () => Promise<void>;
  onSent?: () => void;
  onError: (err: unknown) => void;
}

/** "Send a new code", locked for a short while after each email so it cannot be spammed. */
export function ResendCodeLink({ sentAt, send, onSent, onError }: Props) {
  const { colors } = useTheme();
  const [left, markSent] = useResendCooldown(sentAt);
  const [busy, run] = useSingleFlight();
  const [resent, setResent] = useState(false);

  const resend = () =>
    run(async () => {
      setResent(false);
      try {
        await send();
        markSent();
        setResent(true);
        onSent?.();
      } catch (err) {
        onError(err);
      }
    });

  return (
    <View style={styles.root}>
      <AuthLink
        label={left > 0 ? en.auth.resendIn(left) : en.auth.resend}
        align="center"
        disabled={left > 0 || busy}
        onPress={() => void resend()}
      />
      {resent ? (
        <Text style={[styles.sent, { color: colors.textMuted }]} accessibilityLiveRegion="polite">
          {en.auth.resent}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center' },
  sent: { ...type.caption, textAlign: 'center' },
});
