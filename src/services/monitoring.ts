import * as Sentry from '@sentry/react-native';
import type { ComponentType } from 'react';

/**
 * Real-device speed and crash monitoring (Sentry): cold start, slow / frozen frames, screen loads,
 * crashes. Off unless a DSN is configured (`EXPO_PUBLIC_SENTRY_DSN`), and never in development.
 * No personal data is sent: no user id, no IP, no screenshots; the player's data stays on the device.
 */
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Share of sessions whose performance traces are kept: enough for trends, light on the quota. */
const TRACES_SAMPLE_RATE = 0.2;

export const monitoringEnabled = Boolean(DSN) && !__DEV__;

if (monitoringEnabled) {
  Sentry.init({
    dsn: DSN,
    sendDefaultPii: false,
    tracesSampleRate: TRACES_SAMPLE_RATE,
    // Screen-load spans named after the Expo Router route (e.g. /quest/habit/[id]).
    integrations: [Sentry.expoRouterIntegration()],
  });
}

/** Wraps the root layout (touch and render tracing) only when monitoring is on. */
export function withMonitoring(Root: ComponentType<Record<string, unknown>>): ComponentType<Record<string, unknown>> {
  return monitoringEnabled ? Sentry.wrap(Root) : Root;
}
