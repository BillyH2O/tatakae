import { APP_STATE_KEYS } from '../config/appStateKeys';
import { appStateRepo } from '../db/repositories/keyValue';
import type { SqlDb } from '../db/SqlDb';
import type { Clock } from './clock';

/**
 * Anonymous product analytics (PostHog, EU hosting), opt-in only (GDPR / ePrivacy):
 * - nothing is created, stored or sent before the player says yes: the SDK is not even started;
 * - no name, email, quest, journal or category ever leaves the phone: only the events below, with
 *   coarse numbers (rounded minutes, buckets);
 * - saying no later stops it and forgets the anonymous id on the phone.
 * Off on web, in development (unless `EXPO_PUBLIC_ANALYTICS_DEV=1`) and when no key is configured
 * (`EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST` in the EAS environment).
 */

/** Every event the app may send, with the only properties it may carry. */
export type AnalyticsEvent =
  | { name: 'analytics_opt_in'; props: { daysSinceStart: number } }
  | { name: 'onboarding_done'; props: { version: string } }
  | { name: 'focus_session_done'; props: { mode: string; status: string; focusedMin: number; plannedMin: number | null } }
  | { name: 'leaderboard_join'; props: { sharePhoto: boolean } }
  | { name: 'account_linked'; props: { restoredSave: boolean } }
  | { name: 'paywall_view'; props: { place: string } };

export type AnalyticsConsent = 'granted' | 'denied';

/** The part of the PostHog client the app uses (tests pass a fake). */
export interface AnalyticsClient {
  capture(event: string, properties?: Record<string, string | number | boolean | null>): void;
  optOut(): Promise<void> | void;
  reset(): void;
  flush?(): Promise<void> | void;
}

export interface AnalyticsConfig {
  apiKey: string | undefined;
  host: string;
  /** False on web and in development builds. */
  platformAllowed: boolean;
  createClient: (apiKey: string, host: string) => AnalyticsClient;
}

const DEFAULT_HOST = 'https://eu.i.posthog.com';

function createPostHogClient(apiKey: string, host: string): AnalyticsClient {
  // Loaded only once the player agreed: before that the SDK never runs.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PostHog } = require('posthog-react-native') as typeof import('posthog-react-native');
  return new PostHog(apiKey, {
    host,
    // Anonymous only: no person profile, no geolocation from the IP.
    personProfiles: 'identified_only',
    disableGeoip: true,
    // App opened / backgrounded: what retention (D1, D7, D30) is built on.
    captureAppLifecycleEvents: true,
    enableSessionReplay: false,
  });
}

let config: AnalyticsConfig = {
  apiKey: process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim() || undefined,
  host: process.env.EXPO_PUBLIC_POSTHOG_HOST?.trim() || DEFAULT_HOST,
  platformAllowed:
    process.env.EXPO_OS !== 'web' &&
    (typeof __DEV__ === 'undefined' || !__DEV__ || process.env.EXPO_PUBLIC_ANALYTICS_DEV === '1'),
  createClient: createPostHogClient,
};
let client: AnalyticsClient | null = null;

/** Tests replace the configuration; the app keeps the default. */
export function configureAnalytics(next: Partial<AnalyticsConfig>): void {
  client = null;
  config = { ...config, ...next };
}

/** Whether this build can send analytics at all (key set, phone build). The consent question only shows then. */
export function analyticsAvailable(): boolean {
  return Boolean(config.apiKey) && config.platformAllowed;
}

export async function getAnalyticsConsent(db: SqlDb): Promise<AnalyticsConsent | null> {
  const stored = await appStateRepo.get<unknown>(db, APP_STATE_KEYS.analyticsConsent);
  return stored === 'granted' || stored === 'denied' ? stored : null;
}

function start(): void {
  if (client || !analyticsAvailable() || !config.apiKey) return;
  try {
    client = config.createClient(config.apiKey, config.host);
  } catch {
    // Native module missing (old dev client): stay silent rather than crash.
    client = null;
  }
}

async function stop(): Promise<void> {
  const current = client;
  client = null;
  if (!current) return;
  try {
    await current.optOut();
    current.reset();
  } catch {
    // Nothing to do: the client is dropped either way.
  }
}

/** At launch: starts only when the player already agreed. */
export async function initAnalytics(db: SqlDb): Promise<void> {
  if ((await getAnalyticsConsent(db)) === 'granted') start();
}

/** The player's answer, from the first-run question or the Settings switch. */
export async function setAnalyticsConsent(
  db: SqlDb,
  clock: Clock,
  granted: boolean,
  context: { daysSinceStart?: number } = {},
): Promise<void> {
  await appStateRepo.set(db, APP_STATE_KEYS.analyticsConsent, granted ? 'granted' : 'denied', clock.now());
  if (!granted) {
    await stop();
    return;
  }
  const wasRunning = client !== null;
  start();
  if (!wasRunning) track({ name: 'analytics_opt_in', props: { daysSinceStart: Math.max(0, context.daysSinceStart ?? 0) } });
}

/** Sends one event when the player agreed; otherwise does nothing. Never throws. */
export function track(event: AnalyticsEvent): void {
  if (!client) return;
  try {
    client.capture(event.name, event.props);
  } catch {
    // Analytics must never break the app.
  }
}

/** Whole minutes, so no exact duration leaves the phone. */
export const toMinutes = (sec: number | null | undefined): number => Math.max(0, Math.round((sec ?? 0) / 60));
