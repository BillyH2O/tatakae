import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { normalizeEmail } from '../../domain/auth';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { authClient } from '../../services/sync/authClient';
import { AuthField } from '../../ui/auth/AuthField';
import { emailError, param, serverError } from '../../ui/auth/authForm';
import { AuthError, AuthScene } from '../../ui/auth/AuthScene';
import { HolographicGameButton } from '../../ui/components/HolographicGameButton';

const t = en.auth.forgot;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(param(params.email));
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();

  const submit = () =>
    run(async () => {
      setTried(true);
      setError(null);
      if (emailError(email)) return;
      const address = normalizeEmail(email);
      try {
        await authClient.requestPasswordReset(address);
        // Push, not replace: back returns here to fix a mistyped address.
        router.push({ pathname: '/auth/reset-password', params: { email: address, sentAt: String(systemClock.now()) } });
      } catch (err) {
        setError(serverError(err));
      }
    });

  return (
    <AuthScene art="road" title={t.title} note={t.note}>
      <AuthField
        kind="email"
        label={en.auth.email}
        value={email}
        onChangeText={setEmail}
        error={tried ? emailError(email) : null}
        autoFocus={!params.email}
        returnKeyType="send"
        onSubmitEditing={() => void submit()}
      />
      <AuthError message={error} />
      <HolographicGameButton label={t.submit} onPress={() => void submit()} loading={busy} disabled={busy} fullWidth tone="active" scheme="deep" edgeLight />
    </AuthScene>
  );
}
