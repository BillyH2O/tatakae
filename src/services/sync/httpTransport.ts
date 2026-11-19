import { CLOUD } from '../../config/cloud';
import { fetchWithTimeout } from '../net/fetchWithTimeout';
import { AuthError, authClient } from './authClient';
import type { SyncTransport } from './syncService';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const jwt = await authClient.getJwt();
  let res: Response;
  try {
    res = await fetchWithTimeout(`${CLOUD.syncApiUrl}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
    });
  } catch {
    throw new AuthError('network');
  }
  if (res.status === 401) throw new AuthError('expired');
  if (!res.ok) throw new Error(`sync ${path} failed: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** The deployed `server/api` Function, authenticated with the signed-in account. */
export const httpTransport: SyncTransport = {
  push: (body) => request('/sync/push', { method: 'POST', body: JSON.stringify(body) }),
  pull: (since, deviceId) =>
    request(`/sync/pull?since=${since}&deviceId=${encodeURIComponent(deviceId)}`),
};
