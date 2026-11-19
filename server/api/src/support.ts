// Support messages: the app posts { message, replyTo?, meta? } and the API mails it to `SUPPORT_EMAIL`.
// The address and the mail key live only on the server; the app never sees them.

export const SUPPORT_LIMITS = { minMessage: 5, maxMessage: 4000, maxReplyTo: 254, maxMeta: 200 } as const;

/** Per-address cap: a public, unauthenticated route must not become a mail cannon. */
export const SUPPORT_RATE = { max: 5, windowMs: 60 * 60_000 } as const;

export interface SupportInput {
  message: string;
  replyTo: string | null;
  meta: string | null;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;

export function parseSupportInput(body: unknown): Parsed<SupportInput> {
  if (!body || typeof body !== 'object') return { ok: false, error: 'body must be an object' };
  const raw = body as Record<string, unknown>;
  if (typeof raw.message !== 'string') return { ok: false, error: 'message required' };
  const message = raw.message.trim();
  if (message.length < SUPPORT_LIMITS.minMessage) return { ok: false, error: 'message too short' };
  if (message.length > SUPPORT_LIMITS.maxMessage) return { ok: false, error: 'message too long' };

  let replyTo: string | null = null;
  if (raw.replyTo !== undefined && raw.replyTo !== null && raw.replyTo !== '') {
    if (typeof raw.replyTo !== 'string') return { ok: false, error: 'invalid replyTo' };
    const email = raw.replyTo.trim();
    if (email.length > SUPPORT_LIMITS.maxReplyTo || !EMAIL.test(email)) return { ok: false, error: 'invalid replyTo' };
    replyTo = email;
  }

  const meta =
    typeof raw.meta === 'string' && raw.meta.trim()
      ? raw.meta.trim().replace(/[\r\n]+/g, ' ').slice(0, SUPPORT_LIMITS.maxMeta)
      : null;
  return { ok: true, value: { message, replyTo, meta } };
}

/** Fixed-window counter per key, in memory (best effort: resets when the function restarts). */
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, { start: number; count: number }>();
  return (key: string, now: number): boolean => {
    const entry = hits.get(key);
    if (!entry || now - entry.start >= windowMs) {
      if (hits.size > 10_000) hits.clear();
      hits.set(key, { start: now, count: 1 });
      return true;
    }
    if (entry.count >= max) return false;
    entry.count += 1;
    return true;
  };
}

export interface SupportMailEnv {
  SUPPORT_EMAIL?: string;
  RESEND_API_KEY?: string;
  SUPPORT_FROM_EMAIL?: string;
}

export type SendResult = 'sent' | 'not_configured' | 'failed';

/** Sends the message through the Resend HTTP API (no SDK needed). */
export async function sendSupportMail(
  input: SupportInput,
  env: SupportMailEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  const to = env.SUPPORT_EMAIL?.trim();
  const key = env.RESEND_API_KEY?.trim();
  if (!to || !key) return 'not_configured';
  const from = env.SUPPORT_FROM_EMAIL?.trim() || 'Tatakae Support <onboarding@resend.dev>';
  const firstLine = input.message.split('\n')[0]!.slice(0, 60);
  const text = [
    input.message,
    '',
    '---',
    `Reply to: ${input.replyTo ?? '(not given)'}`,
    input.meta ? `App: ${input.meta}` : null,
  ]
    .filter((line) => line !== null)
    .join('\n');
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `[Tatakae support] ${firstLine}`,
      text,
      ...(input.replyTo ? { reply_to: input.replyTo } : {}),
    }),
  });
  if (!res.ok) {
    console.error('[support] mail failed', res.status, await res.text().catch(() => ''));
    return 'failed';
  }
  return 'sent';
}
