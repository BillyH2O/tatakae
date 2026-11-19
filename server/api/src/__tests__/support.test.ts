/** @jest-environment node */
import { createRateLimiter, parseSupportInput, sendSupportMail } from '../support';

describe('parseSupportInput', () => {
  it('trims the message and accepts a missing reply address', () => {
    expect(parseSupportInput({ message: '  The timer froze  ' })).toEqual({
      ok: true,
      value: { message: 'The timer froze', replyTo: null, meta: null },
    });
  });

  it('rejects short, long or missing messages', () => {
    expect(parseSupportInput({ message: 'hi' }).ok).toBe(false);
    expect(parseSupportInput({ message: 'x'.repeat(4001) }).ok).toBe(false);
    expect(parseSupportInput({}).ok).toBe(false);
    expect(parseSupportInput(null).ok).toBe(false);
  });

  it('validates the reply address and flattens meta to one line', () => {
    expect(parseSupportInput({ message: 'Hello there', replyTo: 'nope' }).ok).toBe(false);
    expect(parseSupportInput({ message: 'Hello there', replyTo: 'a@b.co\nBcc: x@y.z' }).ok).toBe(false);
    const ok = parseSupportInput({ message: 'Hello there', replyTo: ' me@mail.com ', meta: 'ios\n1.0' });
    expect(ok).toEqual({ ok: true, value: { message: 'Hello there', replyTo: 'me@mail.com', meta: 'ios 1.0' } });
  });
});

describe('createRateLimiter', () => {
  it('allows max calls per window then resets', () => {
    const allow = createRateLimiter(2, 1000);
    expect(allow('ip', 0)).toBe(true);
    expect(allow('ip', 10)).toBe(true);
    expect(allow('ip', 20)).toBe(false);
    expect(allow('other', 20)).toBe(true);
    expect(allow('ip', 1000)).toBe(true);
  });
});

describe('sendSupportMail', () => {
  const input = { message: 'Bug report\nmore', replyTo: 'me@mail.com', meta: 'ios 1.0.0' };

  it('is not configured without the address or the key', async () => {
    const fetchImpl = jest.fn();
    expect(await sendSupportMail(input, { RESEND_API_KEY: 'k' }, fetchImpl)).toBe('not_configured');
    expect(await sendSupportMail(input, { SUPPORT_EMAIL: 'a@b.co' }, fetchImpl)).toBe('not_configured');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('posts to Resend with the support address as recipient', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const result = await sendSupportMail(input, { SUPPORT_EMAIL: 'support@x.io', RESEND_API_KEY: 'key' }, fetchImpl);
    expect(result).toBe('sent');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    const sent = JSON.parse(init.body);
    expect(sent.to).toEqual(['support@x.io']);
    expect(sent.reply_to).toBe('me@mail.com');
    expect(sent.subject).toBe('[Tatakae support] Bug report');
    expect(sent.text).toContain('ios 1.0.0');
  });

  it('reports a refused send', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status: 422, text: async () => 'bad' });
    expect(await sendSupportMail(input, { SUPPORT_EMAIL: 'a@b.co', RESEND_API_KEY: 'k' }, fetchImpl)).toBe('failed');
  });
});
