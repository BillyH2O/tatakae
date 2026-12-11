import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import { CLOUD } from '../../config/cloud';
import { fetchWithTimeout } from '../net/fetchWithTimeout';

/**
 * Neon Auth (managed Better Auth) over plain HTTP, so it works the same on iOS, Android and web.
 * Sign-in returns a session token (`set-auth-token`), kept in the keychain / keystore; it is
 * exchanged for a short-lived JWT (`/token`) that the sync API verifies.
 */

const SESSION_KEY = 'tatakae.cloudSession';
const SESSION_COOKIE_KEY = 'tatakae.cloudSessionCookie';

export interface Account {
  email: string;
  name: string;
}

export class AuthError extends Error {
  constructor(
    readonly code:
      | 'invalid_credentials'
      | 'email_taken'
      | 'weak_password'
      | 'invalid_email'
      | 'verify_email'
      | 'invalid_code'
      | 'code_expired'
      | 'too_many_attempts'
      | 'wrong_password'
      | 'rate_limited'
      | 'expired'
      | 'provider_cancelled'
      | 'provider_unavailable'
      | 'account_exists'
      | 'network'
      | 'unknown',
    message: string = code,
  ) {
    super(message);
  }
}

/** An open session: its token and, on native, the cookie Neon Auth wants next to it. */
interface StoredSession {
  token: string;
  /** `name=value`. Null on web (the browser keeps it) and for sessions saved by older versions. */
  cookie: string | null;
}

// SecureStore has no web implementation; the web preview keeps the token in localStorage.
const storage = {
  get: (key: string): Promise<string | null> =>
    Platform.OS === 'web'
      ? Promise.resolve(globalThis.localStorage?.getItem(key) ?? null)
      : SecureStore.getItemAsync(key),
  set: (key: string, value: string): Promise<void> =>
    Platform.OS === 'web'
      ? Promise.resolve(globalThis.localStorage?.setItem(key, value))
      : SecureStore.setItemAsync(key, value),
  clear: (key: string): Promise<void> =>
    Platform.OS === 'web'
      ? Promise.resolve(globalThis.localStorage?.removeItem(key))
      : SecureStore.deleteItemAsync(key),
};

const store = {
  async get(): Promise<StoredSession | null> {
    const token = await storage.get(SESSION_KEY);
    return token ? { token, cookie: await storage.get(SESSION_COOKIE_KEY) } : null;
  },
  async set({ token, cookie }: StoredSession): Promise<void> {
    // The cookie first: a token must never sit next to the cookie of a previous account.
    if (cookie) await storage.set(SESSION_COOKIE_KEY, cookie);
    else await storage.clear(SESSION_COOKIE_KEY);
    await storage.set(SESSION_KEY, token);
  },
  async clear(): Promise<void> {
    await storage.clear(SESSION_KEY);
    await storage.clear(SESSION_COOKIE_KEY);
  },
};

let jwtCache: { token: string; expiresAt: number } | null = null;

/** Screens showing the account refresh when a session starts or ends anywhere in the app. */
const accountListeners = new Set<() => void>();
function accountChanged() {
  for (const listener of accountListeners) listener();
}

async function call(path: string, init: RequestInit & { session?: StoredSession; cookie?: string } = {}): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (init.session) headers.Authorization = `Bearer ${init.session.token}`;
  const cookie = init.cookie ?? init.session?.cookie;
  if (cookie) headers.Cookie = cookie;
  // Neon Auth answers 403 to a POST that carries a cookie without a trusted `Origin` (sign-out,
  // change password). Browsers set it themselves; a native app has to.
  if (Platform.OS !== 'web') headers.Origin = CLOUD.syncApiUrl;
  try {
    // Neon Auth refuses the bearer token alone on `/token`: the session cookie has to go too.
    // A cookie sent by hand only reaches the server with the platform store off: on iOS, the
    // stored cookies for the domain otherwise replace the hand-written `Cookie` header. With the
    // store off, the cookies of the response are not kept either: `keepSession` saves the session one.
    return await fetchWithTimeout(`${CLOUD.authUrl}${path}`, {
      ...init,
      headers,
      credentials: cookie ? 'omit' : 'include',
    });
  } catch {
    throw new AuthError('network');
  }
}

async function errorFrom(res: Response): Promise<AuthError> {
  const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
  const code = body.code ?? '';
  if (code === 'INVALID_EMAIL_OR_PASSWORD') return new AuthError('invalid_credentials', body.message);
  if (code.includes('USER_ALREADY_EXISTS')) return new AuthError('email_taken', body.message);
  if (code.includes('PASSWORD_TOO')) return new AuthError('weak_password', body.message);
  if (code === 'EMAIL_NOT_VERIFIED') return new AuthError('verify_email', body.message);
  if (code === 'INVALID_EMAIL') return new AuthError('invalid_email', body.message);
  if (code === 'INVALID_OTP') return new AuthError('invalid_code', body.message);
  if (code === 'OTP_EXPIRED') return new AuthError('code_expired', body.message);
  if (code === 'TOO_MANY_ATTEMPTS') return new AuthError('too_many_attempts', body.message);
  if (code === 'INVALID_PASSWORD') return new AuthError('wrong_password', body.message);
  // The provider is not switched on in Neon Auth (Apple until its keys are added).
  if (code === 'PROVIDER_NOT_SUPPORTED') return new AuthError('provider_unavailable', body.message);
  if (res.status === 429) return new AuthError('rate_limited', body.message);
  return new AuthError('unknown', body.message ?? `HTTP ${res.status}`);
}

type SessionBody = {
  token?: string | null;
  /** `/get-session` (the OAuth verifier exchange) nests the token here. */
  session?: { token?: string | null } | null;
  user?: { email: string; name: string };
};

async function post(path: string, body: object, session?: StoredSession): Promise<Response> {
  const res = await call(path, { method: 'POST', body: JSON.stringify(body), session });
  if (!res.ok) throw await errorFrom(res);
  return res;
}

/** Keeps the session a response carries. Null when it carries none. */
async function keepSession(res: Response, data: SessionBody): Promise<Account | null> {
  const token = res.headers.get('set-auth-token') ?? data.token ?? data.session?.token;
  if (!token) return null;
  await store.set({ token, cookie: sessionCookie(res.headers.get('set-cookie')) });
  jwtCache = null;
  accountChanged();
  return { email: data.user?.email ?? '', name: data.user?.name ?? '' };
}

async function startSession(path: '/sign-in/email' | '/sign-up/email', body: object): Promise<Account> {
  const res = await post(path, body);
  const account = await keepSession(res, (await res.json()) as SessionBody);
  // No session means the project asks for email verification before the first sign-in.
  if (!account) throw new AuthError('verify_email');
  return account;
}

export type SocialProvider = 'google' | 'apple';

/** `name=value` of the OAuth challenge cookie from a `set-cookie` header, when the platform shows it. */
export function challengeCookie(setCookie: string | null): string | null {
  // Neon Auth sets the cookie twice, once under a misspelled name (`session_challange`): send both.
  const found = (setCookie ?? '').match(/__Secure-neon-auth\.session_chall[ae]nge=[^;,\s]+/g);
  return found?.length ? found.join('; ') : null;
}

/** `name=value` of the session cookie from a `set-cookie` header, when the platform shows it (not on web). */
export function sessionCookie(setCookie: string | null): string | null {
  return /__Secure-neon-auth\.session_token=[^;,\s]+/.exec(setCookie ?? '')?.[0] ?? null;
}

/** Where the system browser hands control back to the app (the `tatakae` scheme of app.json). */
const OAUTH_APP_RETURN = 'tatakae://auth/callback';
/** Neon Auth only returns to an http(s) trusted domain: the sync API serves a page that forwards to the app. */
const OAUTH_BOUNCE = `${CLOUD.syncApiUrl}/auth/callback`;

export const authClient = {
  signIn: (email: string, password: string) => startSession('/sign-in/email', { email, password }),

  /**
   * Google / Apple through the system browser: Neon Auth runs the OAuth dance, then redirects to the
   * bounce page with a one-time `neon_auth_session_verifier`, which is exchanged here for a session.
   */
  async signInWithProvider(provider: SocialProvider): Promise<Account> {
    const res = await post('/sign-in/social', { provider, callbackURL: OAUTH_BOUNCE, disableRedirect: true });
    // The verifier only opens a session next to this challenge cookie. The platform cookie store
    // should keep it, but it is sent by hand too in case the store dropped it (it is `Partitioned`).
    const challenge = challengeCookie(res.headers.get('set-cookie'));
    const { url } = (await res.json()) as { url?: string };
    if (!url) throw new AuthError('provider_unavailable');
    const result = await WebBrowser.openAuthSessionAsync(url, OAUTH_APP_RETURN);
    if (result.type !== 'success') throw new AuthError('provider_cancelled');
    const verifier = /[?&]neon_auth_session_verifier=([^&#]+)/.exec(result.url)?.[1];
    if (!verifier) {
      const raw = /[?&]error=([^&#]+)/.exec(result.url)?.[1];
      const reason = raw ? decodeURIComponent(raw) : null;
      // The email already belongs to an account made another way, and Neon Auth will not link them.
      if (reason === 'account_not_linked') throw new AuthError('account_exists', reason);
      throw new AuthError('provider_unavailable', reason ?? 'no session verifier');
    }
    const session = await call(`/get-session?neon_auth_session_verifier=${verifier}`, challenge ? { cookie: challenge } : {});
    if (!session.ok) throw await errorFrom(session);
    const sessionBody = (await session.json().catch(() => null)) as SessionBody | null;
    if (!sessionBody) throw new AuthError('provider_unavailable', 'no session returned');
    const account = await keepSession(session, sessionBody);
    if (!account) throw new AuthError('provider_unavailable');
    return account;
  },

  signUp: (email: string, password: string, name: string) =>
    startSession('/sign-up/email', { email, password, name }),

  /** Emails a one-time code to choose a new password. Succeeds even for an unknown address. */
  async requestPasswordReset(email: string): Promise<void> {
    await post('/email-otp/request-password-reset', { email });
  },

  /** Sets a new password with the emailed code. Does not sign in. */
  async resetPassword(email: string, code: string, password: string): Promise<void> {
    await post('/email-otp/reset-password', { email, otp: code, password });
  },

  /** Emails a code that confirms the address (accounts created while verification is on). */
  async sendVerificationCode(email: string): Promise<void> {
    await post('/email-otp/send-verification-otp', { email, type: 'email-verification' });
  },

  /** Confirms the address. Returns the account when the server signs in at the same time. */
  async verifyEmail(email: string, code: string): Promise<Account | null> {
    const res = await post('/email-otp/verify-email', { email, otp: code });
    return keepSession(res, (await res.json()) as SessionBody);
  },

  /** Changes the password and signs out every other device (this one gets a fresh session). */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const session = await store.get();
    if (!session) throw new AuthError('expired');
    const res = await post('/change-password', { currentPassword, newPassword, revokeOtherSessions: true }, session);
    await keepSession(res, (await res.json()) as SessionBody);
  },

  /** Called whenever a session starts or ends. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void {
    accountListeners.add(listener);
    return () => {
      accountListeners.delete(listener);
    };
  },

  /** The signed-in account, or null (no session, or the server ended it). */
  async getAccount(): Promise<Account | null> {
    const session = await store.get();
    if (!session) return null;
    const res = await call('/get-session', { session });
    if (!res.ok) throw await errorFrom(res);
    const data = (await res.json()) as { user?: { email: string; name: string } } | null;
    if (!data?.user) {
      await store.clear();
      return null;
    }
    return { email: data.user.email, name: data.user.name };
  },

  /** A JWT for the sync API, reused until a minute before it expires. */
  async getJwt(now = Date.now()): Promise<string> {
    if (jwtCache && jwtCache.expiresAt - 60_000 > now) return jwtCache.token;
    const session = await store.get();
    if (!session) throw new AuthError('expired');
    const res = await call('/token', { session });
    if (res.status === 401) {
      await store.clear();
      accountChanged();
      throw new AuthError('expired');
    }
    if (!res.ok) throw await errorFrom(res);
    const { token } = (await res.json()) as { token: string };
    jwtCache = { token, expiresAt: jwtExpiry(token) ?? now + 5 * 60_000 };
    return token;
  },

  async signOut(): Promise<void> {
    const session = await store.get();
    jwtCache = null;
    await store.clear();
    accountChanged();
    if (session) await call('/sign-out', { method: 'POST', session, body: '{}' }).catch(() => undefined);
  },
};

function jwtExpiry(token: string): number | null {
  try {
    const part = token.split('.')[1] ?? '';
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: number }).exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}
