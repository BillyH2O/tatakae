import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { normalizeEmail } from '../../domain/auth';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { linkDevice } from '../../services/sync/accountService';
import { AuthError as AuthFailure, type SocialProvider, authClient } from '../../services/sync/authClient';
import { AuthDivider, SocialButton } from '../../ui/auth/SocialButton';
import { type AuthInput, AuthField } from '../../ui/auth/AuthField';
import { currentPasswordError, emailError, leaveAuth, param, serverError } from '../../ui/auth/authForm';
import { AuthError, AuthLink } from '../../ui/auth/AuthScene';
import { SystemAuthScene } from '../../ui/auth/SystemAuthScene';
import { HolographicGameButton } from '../../ui/components/HolographicGameButton';
import { useTheme } from '../../ui/theme/ThemeProvider';

const t = en.auth.signIn;

export default function SignInScreen() {
  const db = useDb();
  const { palette } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; notice?: string }>();
  const [email, setEmail] = useState(param(params.email));
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();
  const passwordRef = useRef<AuthInput>(null);
  const notice = param(params.notice);

  const submit = () =>
    run(async () => {
      setTried(true);
      setError(null);
      if (emailError(email) || currentPasswordError(password)) return;
      try {
        await authClient.signIn(normalizeEmail(email), password);
        leaveAuth(router, await linkDevice(db));
      } catch (err) {
        if (err instanceof AuthFailure && err.code === 'verify_email') {
          router.push({ pathname: '/auth/verify-email', params: { email: normalizeEmail(email), send: '1' } });
          return;
        }
        setError(serverError(err));
      }
    });

  const social = (provider: SocialProvider) =>
    run(async () => {
      setError(null);
      try {
        await authClient.signInWithProvider(provider);
        leaveAuth(router, await linkDevice(db));
      } catch (err) {
        if (!(err instanceof AuthFailure && err.code === 'provider_cancelled')) setError(serverError(err));
      }
    });

  return (
    <SystemAuthScene
      line={t.line}
      note={notice ? undefined : t.note}
      notice={notice === 'verified' ? t.verified : notice === 'passwordChanged' ? t.passwordChanged : null}
    >
      <View style={styles.social}>
        <SocialButton brand="google" label={t.continueGoogle} variant="system" disabled={busy} onPress={() => void social('google')} />
        <SocialButton brand="apple" label={t.continueApple} variant="system" disabled={busy} onPress={() => void social('apple')} />
      </View>
      <AuthDivider label={t.or} tint={palette.secondary} />
      <AuthField
        kind="email"
        variant="system"
        label={en.auth.email}
        value={email}
        onChangeText={setEmail}
        error={tried ? emailError(email) : null}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <AuthField
        ref={passwordRef}
        kind="password"
        variant="system"
        label={en.auth.password}
        value={password}
        onChangeText={setPassword}
        error={tried ? currentPasswordError(password) : null}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        autoFocus={Boolean(params.email)}
      />
      <AuthLink
        label={t.forgot}
        align="right"
        onPress={() => router.push({ pathname: '/auth/forgot-password', params: { email: normalizeEmail(email) } })}
      />
      <AuthError message={error} />
      <HolographicGameButton label={t.submit} onPress={() => void submit()} loading={busy} disabled={busy} fullWidth tone="active" scheme="deep" edgeLight soundGain={0.35} />
      <AuthLink
        prompt={t.switchPrompt}
        label={t.switchAction}
        align="center"
        disabled={busy}
        onPress={() => router.replace({ pathname: '/auth/sign-up', params: { email: normalizeEmail(email) } })}
      />
    </SystemAuthScene>
  );
}

const styles = StyleSheet.create({ social: { gap: 12 } });
