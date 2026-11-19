/** @jest-environment node */
import { createMigratedDb } from '../../test/factories';
import { createFakeClock } from '../../test/fakeClock';
import {
  type AnalyticsClient,
  analyticsAvailable,
  configureAnalytics,
  getAnalyticsConsent,
  initAnalytics,
  setAnalyticsConsent,
  toMinutes,
  track,
} from '../analytics';

const NOW = Date.UTC(2026, 10, 18, 9);

function fakeClient() {
  const captured: { event: string; props?: Record<string, unknown> }[] = [];
  const client: AnalyticsClient & { optedOut: boolean; resets: number } = {
    optedOut: false,
    resets: 0,
    capture: (event, props) => {
      captured.push({ event, props });
    },
    optOut: () => {
      client.optedOut = true;
    },
    reset: () => {
      client.resets += 1;
    },
  };
  return { client, captured };
}

function setup(over: Partial<Parameters<typeof configureAnalytics>[0]> = {}) {
  const fake = fakeClient();
  const createClient = jest.fn(() => fake.client);
  configureAnalytics({ apiKey: 'phc_test', host: 'https://eu.i.posthog.com', platformAllowed: true, createClient, ...over });
  return { ...fake, createClient };
}

const session = { name: 'focus_session_done', props: { mode: 'countdown', status: 'completed', focusedMin: 25, plannedMin: 25 } } as const;

describe('analytics consent', () => {
  it('sends nothing and starts nothing before the player answers', async () => {
    const { createClient, captured } = setup();
    const db = await createMigratedDb(NOW);
    await initAnalytics(db);
    track(session);
    expect(await getAnalyticsConsent(db)).toBeNull();
    expect(createClient).not.toHaveBeenCalled();
    expect(captured).toEqual([]);
  });

  it('starts on yes, sends the opt-in then the events', async () => {
    const { createClient, captured } = setup();
    const db = await createMigratedDb(NOW);
    await setAnalyticsConsent(db, createFakeClock(NOW), true, { daysSinceStart: 2 });
    track(session);
    expect(createClient).toHaveBeenCalledWith('phc_test', 'https://eu.i.posthog.com');
    expect(captured).toEqual([
      { event: 'analytics_opt_in', props: { daysSinceStart: 2 } },
      { event: 'focus_session_done', props: session.props },
    ]);
    expect(await getAnalyticsConsent(db)).toBe('granted');
  });

  it('stops on no: opts out, forgets the anonymous id, sends nothing more', async () => {
    const { client, captured } = setup();
    const db = await createMigratedDb(NOW);
    const clock = createFakeClock(NOW);
    await setAnalyticsConsent(db, clock, true);
    await setAnalyticsConsent(db, clock, false);
    track(session);
    expect(client.optedOut).toBe(true);
    expect(client.resets).toBe(1);
    expect(captured.map((c) => c.event)).toEqual(['analytics_opt_in']);
    expect(await getAnalyticsConsent(db)).toBe('denied');
  });

  it('restarts at launch only after a yes', async () => {
    const db = await createMigratedDb(NOW);
    setup();
    await setAnalyticsConsent(db, createFakeClock(NOW), true);

    const next = setup();
    await initAnalytics(db);
    track(session);
    expect(next.captured.map((c) => c.event)).toEqual(['focus_session_done']);
  });

  it('is unavailable without a key or on web / development builds', async () => {
    setup({ apiKey: undefined });
    expect(analyticsAvailable()).toBe(false);
    const { createClient } = setup({ platformAllowed: false });
    expect(analyticsAvailable()).toBe(false);
    await setAnalyticsConsent(await createMigratedDb(NOW), createFakeClock(NOW), true);
    expect(createClient).not.toHaveBeenCalled();
  });

  it('never breaks the app when the SDK throws', async () => {
    setup({
      createClient: () => ({
        capture: () => {
          throw new Error('sdk');
        },
        optOut: () => undefined,
        reset: () => undefined,
      }),
    });
    await setAnalyticsConsent(await createMigratedDb(NOW), createFakeClock(NOW), true);
    expect(() => track(session)).not.toThrow();
  });
});

describe('toMinutes', () => {
  it('rounds to whole minutes', () => {
    expect(toMinutes(1490)).toBe(25);
    expect(toMinutes(null)).toBe(0);
    expect(toMinutes(-30)).toBe(0);
  });
});
