import { fetchWithTimeout } from '../net/fetchWithTimeout';
import { AuthError, authClient, challengeCookie, sessionCookie } from '../sync/authClient';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-secure-store', () => {
  const values = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void values.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void values.delete(key)),
  };
});
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('../net/fetchWithTimeout', () => ({ fetchWithTimeout: jest.fn() }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const WebBrowser = require('expo-web-browser') as { openAuthSessionAsync: jest.Mock };
const fetchMock = fetchWithTimeout as jest.Mock;

const json = (body: unknown, init: { status?: number; headers?: Record<string, string> } = {}) =>
  new Response(JSON.stringify(body), { status: init.status ?? 200, headers: init.headers });

describe('social sign-in', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    WebBrowser.openAuthSessionAsync.mockReset();
  });

  it('keeps the session the verifier exchange nests under `session.token`', async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(
          { url: 'https://auth.example/init?token=t', redirect: false },
          { headers: { 'set-cookie': '__Secure-neon-auth.session_challenge=abc123; Path=/; Secure' } },
        ),
      )
      .mockResolvedValueOnce(json({ session: { token: 'sess-1' }, user: { email: 'a@b.co', name: 'A' } }));
    WebBrowser.openAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'tatakae://auth/callback?neon_auth_session_verifier=v42',
    });

    await expect(authClient.signInWithProvider('google')).resolves.toEqual({ email: 'a@b.co', name: 'A' });

    const [exchangeUrl, exchangeInit] = fetchMock.mock.calls[1] as [string, { headers: Record<string, string> }];
    expect(exchangeUrl).toContain('/get-session?neon_auth_session_verifier=v42');
    expect(exchangeInit.headers.Cookie).toBe('__Secure-neon-auth.session_challenge=abc123');
  });

  it('says "not available" when the provider is not switched on (Apple without keys)', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: 'Provider is not supported or enabled for this project', code: 'PROVIDER_NOT_SUPPORTED' }, { status: 400 }),
    );
    await expect(authClient.signInWithProvider('apple')).rejects.toMatchObject({ code: 'provider_unavailable' });
  });

  it('carries the provider error back when no verifier comes back', async () => {
    fetchMock.mockResolvedValueOnce(json({ url: 'https://auth.example/init?token=t' }));
    WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'tatakae://auth/callback?error=access_denied' });
    const error = await authClient.signInWithProvider('google').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AuthError);
    expect(error).toMatchObject({ code: 'provider_unavailable', message: 'access_denied' });
  });

  it('says the email is taken when Neon Auth will not link the provider to an existing account', async () => {
    fetchMock.mockResolvedValueOnce(json({ url: 'https://auth.example/init?token=t' }));
    WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'tatakae://auth/callback?error=account_not_linked' });
    await expect(authClient.signInWithProvider('google')).rejects.toMatchObject({ code: 'account_exists' });
  });

  it('sends the challenge cookie by hand with the platform cookie store off', async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(
          { url: 'https://auth.example/init?token=t' },
          { headers: { 'set-cookie': '__Secure-neon-auth.session_challenge=a; Path=/, __Secure-neon-auth.session_challange=a; Path=/' } },
        ),
      )
      .mockResolvedValueOnce(json({ session: { token: 's' }, user: { email: 'a@b.co', name: 'A' } }));
    WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'tatakae://auth/callback?neon_auth_session_verifier=v' });
    await authClient.signInWithProvider('apple');
    const [, init] = fetchMock.mock.calls[1] as [string, { headers: Record<string, string>; credentials: string }];
    expect(init.credentials).toBe('omit');
    expect(init.headers.Cookie).toBe('__Secure-neon-auth.session_challenge=a; __Secure-neon-auth.session_challange=a');
  });

  it('sends the session cookie of the exchange on the calls that follow, until sign-out', async () => {
    const cookie = '__Secure-neon-auth.session_token=s.sig%3D';
    fetchMock
      .mockResolvedValueOnce(
        json({ url: 'https://auth.example/init?token=t' }, { headers: { 'set-cookie': '__Secure-neon-auth.session_challenge=a; Path=/' } }),
      )
      .mockResolvedValueOnce(
        json(
          { session: { token: 's' }, user: { email: 'a@b.co', name: 'A' } },
          { headers: { 'set-cookie': `__Secure-neon-auth.session_challenge=; Max-Age=0, ${cookie}; Path=/; HttpOnly` } },
        ),
      )
      .mockResolvedValueOnce(json({ token: 'jwt' }))
      .mockResolvedValueOnce(json({ success: true }))
      .mockResolvedValueOnce(json({ success: true }));
    WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'tatakae://auth/callback?neon_auth_session_verifier=v' });

    await authClient.signInWithProvider('google');
    await expect(authClient.getJwt()).resolves.toBe('jwt');
    await authClient.signOut();

    for (const [index, path] of [[2, '/token'], [3, '/sign-out']] as const) {
      const [url, init] = fetchMock.mock.calls[index] as [string, { headers: Record<string, string>; credentials: string }];
      expect(url).toContain(path);
      expect(init.headers).toMatchObject({ Cookie: cookie, Authorization: 'Bearer s', Origin: expect.stringMatching(/^https:/) });
      expect(init.credentials).toBe('omit');
    }

    // Nothing of the closed session is left for the next one.
    await authClient.requestPasswordReset('a@b.co');
    const [, next] = fetchMock.mock.calls[4] as [string, { headers: Record<string, string> }];
    expect(next.headers.Cookie).toBeUndefined();
    await expect(authClient.getJwt()).rejects.toMatchObject({ code: 'expired' });
  });

  it('reads the session cookie out of a set-cookie header, not a cleared one', () => {
    expect(sessionCookie('__Secure-neon-auth.session_token=a.b%3D; Path=/')).toBe('__Secure-neon-auth.session_token=a.b%3D');
    expect(sessionCookie('__Secure-neon-auth.session_token=; Max-Age=0')).toBeNull();
    expect(sessionCookie(null)).toBeNull();
  });

  it('fails cleanly when the verifier exchange returns no session', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ url: 'https://auth.example/init?token=t' }))
      .mockResolvedValueOnce(json(null));
    WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'tatakae://auth/callback?neon_auth_session_verifier=v' });
    await expect(authClient.signInWithProvider('apple')).rejects.toMatchObject({ code: 'provider_unavailable' });
  });

  it('reads the challenge cookie out of a set-cookie header', () => {
    expect(challengeCookie('__Secure-neon-auth.session_challenge=x.y; Max-Age=600, other=1')).toBe(
      '__Secure-neon-auth.session_challenge=x.y',
    );
    expect(challengeCookie(null)).toBeNull();
  });
});
