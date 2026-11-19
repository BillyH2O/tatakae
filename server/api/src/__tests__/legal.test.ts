/** @jest-environment node */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { privacyHtml, supportHtml, termsHtml } from '../legal';

const env = { LEGAL_PUBLISHER_NAME: 'Publisher <Co>', LEGAL_PUBLISHER_ADDRESS: '1 rue X, Paris', LEGAL_CONTACT_EMAIL: 'privacy@example.com' };

describe('legal pages', () => {
  it('are public routes of the API', () => {
    const source = readFileSync(join(__dirname, '..', 'index.ts'), 'utf8');
    expect(source).toContain("app.get('/legal/privacy'");
    expect(source).toContain("app.get('/legal/terms'");
    expect(source).toContain("app.get('/legal/support'");
    expect(source).not.toMatch(/app\.use\('\/legal/);
  });

  it('names the controller, escaped, and every off-device data flow', () => {
    const html = privacyHtml(env);
    expect(html).toContain('Publisher &lt;Co&gt;');
    expect(html).toContain('mailto:privacy@example.com');
    for (const topic of ['Sentry', 'Screen Time', 'Photos', 'leaderboard', 'Resend', 'Neon', 'delete-account', 'CNIL', 'Do Not Track', 'us-residents']) {
      expect(html).toContain(topic);
    }
  });

  it('shows a visible placeholder instead of an empty publisher', () => {
    expect(privacyHtml({})).toContain('[to fill: contact email]');
  });

  it('leaves the postal address out when none is set', () => {
    const html = privacyHtml({ LEGAL_PUBLISHER_NAME: 'H2OCorp', LEGAL_CONTACT_EMAIL: 'a@b.co' });
    expect(html).toContain('The data controller is H2OCorp. Contact');
    expect(html).not.toContain('[to fill');
  });

  it('support page gives a contact and links the legal pages', () => {
    const html = supportHtml(env);
    expect(html).toContain('mailto:privacy@example.com');
    expect(html).toContain('Delete account');
    expect(html).toContain('href="./privacy"');
    expect(html).toContain('href="./terms"');
  });

  it('terms state auto-renewal and how to cancel', () => {
    const html = termsHtml(env);
    expect(html).toContain('renews automatically');
    expect(html).toContain('cancel');
    expect(html).toContain('href="./privacy"');
  });
});
