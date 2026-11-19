import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { normalizeEmail } from '../../domain/auth';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { linkDevice } from '../../services/sync/accountService';
import { AuthError as AuthFailure, type SocialProvider, authClient } from '../../services/sync/authClient';
import { type AuthInput, AuthField } from '../../ui/auth/AuthField';
import { AuthDivider, SocialButton } from '../../ui/auth/SocialButton';
import { emailError, leaveAuth, newPasswordError, param, serverError } from '../../ui/auth/authForm';
import { AuthError, AuthLink } from '../../ui/auth/AuthScene';
import { SystemAuthScene } from '../../ui/auth/SystemAuthScene';
import { LegalLinks } from '../../ui/components/LegalLinks';
import { HolographicGameButton } from '../../ui/components/HolographicGameButton';
import { useTheme } from '../../ui/theme/ThemeProvider';

const t = en.auth.signUp;
/** The provider buttons read the same on both screens. */
const ts = en.auth.signIn;

export default function SignUpScreen() {
  const db = useDb();
  const { palette } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(param(params.email));
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();
  const emailRef = useRef<AuthInput>(null);
  const passwordRef = useRef<AuthInput>(null);

  const submit = () =>
    run(async () => {
      setTried(true);
      setError(null);
      if (emailError(email) || newPasswordError(password)) return;
      const address = normalizeEmail(email);
      try {
        await authClient.signUp(address, password, name.trim() || address.split('@')[0] || address);
        leaveAuth(router, await linkDevice(db));
      } catch (err) {
        // The account exists but must be confirmed first: the server has just emailed the code.
        if (err instanceof AuthFailure && err.code === 'verify_email') {
          router.replace({ pathname: '/auth/verify-email', params: { email: address, sentAt: String(systemClock.now()) } });
          return;
        }
        setError(serverError(err));
      }
    });

  /** Google / Apple create the account on first use, exactly as on the sign-in screen. */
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
    <SystemAuthScene line={t.line} note={t.note}>
      <View style={styles.social}>
        <SocialButton brand="google" label={ts.continueGoogle} variant="system" disabled={busy} onPress={() => void social('google')} />
        <SocialButton brand="apple" label={ts.continueApple} variant="system" disabled={busy} onPress={() => void social('apple')} />
      </View>
      <AuthDivider label={ts.or} tint={palette.secondary} />
      <AuthField
        kind="name"
        variant="system"
        label={en.auth.name}
        value={name}
        onChangeText={setName}
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <AuthField
        ref={emailRef}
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
        kind="newPassword"
        variant="system"
        label={en.auth.password}
        value={password}
        onChangeText={setPassword}
        error={tried ? newPasswordError(password) : null}
        hint={t.passwordHint(PRODUCT.auth.passwordMinLength)}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <AuthError message={error} />
      <HolographicGameButton label={t.submit} onPress={() => void submit()} loading={busy} disabled={busy} fullWidth tone="active" scheme="deep" edgeLight soundGain={0.35} />
      <LegalLinks prompt={en.legal.signUpPrompt} disabled={busy} />
      <AuthLink
        prompt={t.switchPrompt}
        label={t.switchAction}
        align="center"
        disabled={busy}
        onPress={() => router.replace({ pathname: '/auth/sign-in', params: { email: normalizeEmail(email) } })}
      />
    </SystemAuthScene>
  );
}

const styles = StyleSheet.create({ social: { gap: 12 } });
