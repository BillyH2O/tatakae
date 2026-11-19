import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { PRODUCT } from '../../config/product';
import { normalizeCode } from '../../domain/auth';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { linkDevice } from '../../services/sync/accountService';
import { authClient } from '../../services/sync/authClient';
import { AuthField } from '../../ui/auth/AuthField';
import { codeError, leaveAuth, param, serverError } from '../../ui/auth/authForm';
import { AuthError, AuthScene } from '../../ui/auth/AuthScene';
import { ResendCodeLink } from '../../ui/auth/ResendCodeLink';
import { HolographicGameButton } from '../../ui/components/HolographicGameButton';

const t = en.auth.verify;

/**
 * Email confirmation by code. Reached after sign-up when the project requires it (the server has
 * sent the code), or after a sign-in refused for an unconfirmed address (`send=1`: we send it).
 */
export default function VerifyEmailScreen() {
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; sentAt?: string; send?: string }>();
  const email = param(params.email);
  const mustSend = param(params.send) === '1';
  const [sentAt, setSentAt] = useState<number | null>(Number(param(params.sentAt)) || null);
  const [code, setCode] = useState('');
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();

  useEffect(() => {
    if (!mustSend) return;
    authClient.sendVerificationCode(email).then(
      () => setSentAt(systemClock.now()),
      (err: unknown) => setError(serverError(err)),
    );
  }, [email, mustSend]);

  const submit = (value = code) =>
    run(async () => {
      setTried(true);
      setError(null);
      if (codeError(value)) return;
      try {
        const account = await authClient.verifyEmail(email, value);
        if (account) {
          leaveAuth(router, await linkDevice(db));
        } else {
          router.replace({ pathname: '/auth/sign-in', params: { email, notice: 'verified' } });
        }
      } catch (err) {
        setError(serverError(err));
      }
    });

  return (
    <AuthScene art="pact" title={t.title} note={t.note(email)}>
      <AuthField
        kind="code"
        label={en.auth.code}
        value={code}
        onChangeText={(value) => {
          const next = normalizeCode(value, PRODUCT.auth.codeLength);
          setCode(next);
          // A full code (typed or autofilled) confirms at once.
          if (next.length === PRODUCT.auth.codeLength) void submit(next);
        }}
        error={tried ? codeError(code) : null}
        autoFocus
      />
      <AuthError message={error} />
      <HolographicGameButton label={t.submit} onPress={() => void submit()} loading={busy} disabled={busy} fullWidth tone="active" scheme="deep" edgeLight />
      <ResendCodeLink
        key={sentAt ?? 'none'}
        sentAt={sentAt}
        send={() => authClient.sendVerificationCode(email)}
        onError={(err) => setError(serverError(err))}
        onSent={() => setError(null)}
      />
    </AuthScene>
  );
}
