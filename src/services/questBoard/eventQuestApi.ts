import { CLOUD } from '../../config/cloud';
import { fetchWithTimeout } from '../net/fetchWithTimeout';
import type { CampaignDraft } from '../../domain/campaigns';
import type { EventQuestDraft } from '../../domain/questBoard';
import { AuthError, authClient } from '../sync/authClient';

/** A refusal of the event-quest API other than a missing or expired sign-in (`AuthError`). */
export class EventQuestApiError extends Error {
  constructor(
    readonly code: 'forbidden' | 'invalid' | 'not_found' | 'too_soon' | 'server',
    message: string = code,
  ) {
    super(message);
    this.name = 'EventQuestApiError';
  }
}

/** JSON call to the cloud API (`server/api`); `signedIn` adds the account's JWT. */
export async function send<T>(path: string, init: RequestInit & { signedIn?: boolean } = {}): Promise<T> {
  const { signedIn, ...request } = init;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (signedIn) headers.Authorization = `Bearer ${await authClient.getJwt()}`;
  let res: Response;
  try {
    res = await fetchWithTimeout(`${CLOUD.syncApiUrl}${path}`, { ...request, headers });
  } catch {
    throw new AuthError('network');
  }
  if (res.status === 401) throw new AuthError('expired');
  if (res.status === 403) throw new EventQuestApiError('forbidden');
  if (res.status === 404) throw new EventQuestApiError('not_found');
  if (res.status === 429) throw new EventQuestApiError('too_soon');
  if (res.status === 400) {
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    throw new EventQuestApiError('invalid', typeof body?.error === 'string' ? body.error : 'invalid');
  }
  if (!res.ok) throw new EventQuestApiError('server', `HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Public: the limited-time quests running now or soon. No account needed. */
export function fetchLiveEventQuests(): Promise<unknown> {
  return send('/quests/live');
}

/** Public: the campaigns running now or soon. No account needed. */
export function fetchLiveCampaigns(): Promise<unknown> {
  return send('/campaigns/live');
}

/** Admin endpoints for campaigns (same admin rule as the event quests). */
export const campaignAdminApi = {
  /** Every campaign, ended ones included (newest start first). */
  list: (): Promise<unknown> => send('/admin/campaigns', { signedIn: true }),
  create: (draft: CampaignDraft): Promise<unknown> =>
    send('/admin/campaigns', { method: 'POST', body: JSON.stringify(draft), signedIn: true }),
  update: (id: string, draft: CampaignDraft): Promise<unknown> =>
    send(`/admin/campaigns/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(draft), signedIn: true }),
  remove: (id: string): Promise<unknown> =>
    send(`/admin/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE', signedIn: true }),
};

/** Admin endpoints of `server/api` (the signed-in account must be listed in `ADMIN_EMAILS` or `ADMIN_USER_IDS`). */
export const eventQuestAdminApi = {
  async isAdmin(): Promise<boolean> {
    const body = await send<{ admin?: unknown }>('/admin/me', { signedIn: true });
    return body.admin === true;
  },
  /** Every quest, ended ones included (newest first). */
  list: (): Promise<unknown> => send('/admin/quests', { signedIn: true }),
  create: (draft: EventQuestDraft): Promise<unknown> =>
    send('/admin/quests', { method: 'POST', body: JSON.stringify(draft), signedIn: true }),
  update: (id: string, draft: EventQuestDraft): Promise<unknown> =>
    send(`/admin/quests/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(draft), signedIn: true }),
  remove: (id: string): Promise<unknown> =>
    send(`/admin/quests/${encodeURIComponent(id)}`, { method: 'DELETE', signedIn: true }),
};
