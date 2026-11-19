import { type Href, useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { PRODUCT } from '../../config/product';
import { useAccount } from '../../hooks/useAccount';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { authClient } from '../../services/sync/authClient';
import { type AuthInput, AuthField } from '../../ui/auth/AuthField';
import { currentPasswordError, newPasswordError, serverError } from '../../ui/auth/authForm';
import { AuthError, AuthLink } from '../../ui/auth/AuthScene';
import { SystemAuthScene } from '../../ui/auth/SystemAuthScene';
import { HolographicGameButton } from '../../ui/components/HolographicGameButton';
import { goBackOr } from '../../ui/navigation/goBackOr';

const t = en.auth.change;

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { account } = useAccount();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, run] = useSingleFlight();
  const nextRef = useRef<AuthInput>(null);

  const submit = () =>
    run(async () => {
      setTried(true);
      setError(null);
      if (currentPasswordError(current) || newPasswordError(next)) return;
      try {
        await authClient.changePassword(current, next);
        setDone(true);
        setCurrent('');
        setNext('');
        setTried(false);
      } catch (err) {
        setError(serverError(err));
      }
    });

  if (done) {
    return (
      <SystemAuthScene line={t.line} notice={t.done}>
        <HolographicGameButton label={en.common.done} onPress={() => goBackOr(router, '/settings/account' as Href)} fullWidth tone="active" scheme="deep" edgeLight soundGain={0.35} />
      </SystemAuthScene>
    );
  }

  return (
    <SystemAuthScene line={t.line} note={t.note}>
      <AuthField
        kind="password"
        variant="system"
        label={en.auth.currentPassword}
        value={current}
        onChangeText={setCurrent}
        error={tried ? currentPasswordError(current) : null}
        returnKeyType="next"
        onSubmitEditing={() => nextRef.current?.focus()}
      />
      <AuthField
        ref={nextRef}
        kind="newPassword"
        variant="system"
        label={en.auth.newPassword}
        value={next}
        onChangeText={setNext}
        error={tried ? newPasswordError(next) : null}
        hint={en.auth.signUp.passwordHint(PRODUCT.auth.passwordMinLength)}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <AuthLink
        label={t.forgot}
        align="right"
        disabled={busy || !account}
        onPress={() => router.push({ pathname: '/auth/forgot-password', params: { email: account?.email ?? '' } })}
      />
      <AuthError message={error} />
      <HolographicGameButton label={t.submit} onPress={() => void submit()} loading={busy} disabled={busy} fullWidth tone="active" scheme="deep" edgeLight soundGain={0.35} />
    </SystemAuthScene>
  );
}
