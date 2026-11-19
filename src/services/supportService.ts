import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { CLOUD } from '../config/cloud';
import { fetchWithTimeout } from './net/fetchWithTimeout';

/** Same bounds as the server (`server/api/src/support.ts`). */
export const SUPPORT_MESSAGE = { min: 5, max: 4000 } as const;

export type SupportSendError = 'network' | 'too_soon' | 'invalid' | 'unavailable';

export class SupportError extends Error {
  constructor(readonly code: SupportSendError) {
    super(code);
    this.name = 'SupportError';
  }
}

/**
 * Posts a support message to the cloud API, which mails it to the support address set on the
 * server. No account needed; the reply address is optional.
 */
export async function sendSupportMessage(message: string, replyTo: string): Promise<void> {
  const meta = `${Platform.OS} ${String(Platform.Version)} · v${Constants.expoConfig?.version ?? '?'}`;
  let res: Response;
  try {
    res = await fetchWithTimeout(`${CLOUD.syncApiUrl}/support`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message.trim(), replyTo: replyTo.trim() || null, meta }),
    });
  } catch {
    throw new SupportError('network');
  }
  if (res.ok) return;
  if (res.status === 429) throw new SupportError('too_soon');
  if (res.status === 400) throw new SupportError('invalid');
  throw new SupportError('unavailable');
}
