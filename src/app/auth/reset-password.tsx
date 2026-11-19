import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { PRODUCT } from '../../config/product';
import { normalizeCode } from '../../domain/auth';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { linkDevice } from '../../services/sync/accountService';
import { authClient } from '../../services/sync/authClient';
import { type AuthInput, AuthField } from '../../ui/auth/AuthField';
import { codeError, leaveAuth, newPasswordError, param, serverError } from '../../ui/auth/authForm';
import { AuthError, AuthLink, AuthScene } from '../../ui/auth/AuthScene';
import { ResendCodeLink } from '../../ui/auth/ResendCodeLink';
import { HolographicGameButton } from '../../ui/components/HolographicGameButton';
import { goBackOr } from '../../ui/navigation/goBackOr';

const t = en.auth.reset;

export default function ResetPasswordScreen() {
  const db = useDb();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; sentAt?: string }>();
  const email = param(params.email);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();
  const passwordRef = useRef<AuthInput>(null);

  const submit = () =>
    run(async () => {
      setTried(true);
      setError(null);
      if (codeError(code) || newPasswordError(password)) return;
      try {
        await authClient.resetPassword(email, code, password);
      } catch (err) {
        setError(serverError(err));
        return;
      }
      // The new password works now: sign in with it so nothing has to be typed twice.
      try {
        await authClient.signIn(email, password);
        leaveAuth(router, await linkDevice(db));
      } catch {
        router.replace({ pathname: '/auth/sign-in', params: { email, notice: 'passwordChanged' } });
      }
    });

  return (
    <AuthScene art="road" title={t.title} note={t.note(email)}>
      <AuthField
        kind="code"
        label={en.auth.code}
        value={code}
        onChangeText={(value) => {
          const next = normalizeCode(value, PRODUCT.auth.codeLength);
          setCode(next);
          if (next.length === PRODUCT.auth.codeLength) passwordRef.current?.focus();
        }}
        error={tried ? codeError(code) : null}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        autoFocus
      />
      <AuthField
        ref={passwordRef}
        kind="newPassword"
        label={en.auth.newPassword}
        value={password}
        onChangeText={setPassword}
        error={tried ? newPasswordError(password) : null}
        hint={en.auth.signUp.passwordHint(PRODUCT.auth.passwordMinLength)}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <AuthError message={error} />
      <HolographicGameButton label={t.submit} onPress={() => void submit()} loading={busy} disabled={busy} fullWidth tone="active" scheme="deep" edgeLight />
      <ResendCodeLink
        sentAt={Number(param(params.sentAt)) || null}
        send={() => authClient.requestPasswordReset(email)}
        onError={(err) => setError(serverError(err))}
        onSent={() => setError(null)}
      />
      <AuthLink label={t.otherEmail} align="center" disabled={busy} onPress={() => goBackOr(router, '/auth/forgot-password' as Href)} />
    </AuthScene>
  );
}
