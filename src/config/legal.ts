import { CLOUD } from './cloud';

/**
 * Public Privacy Policy and Terms of Use, served by the cloud API (`server/api/src/legal.ts`).
 * The same URLs go in App Store Connect and Google Play Console. `EXPO_PUBLIC_*` overrides them,
 * e.g. once the pages move to a website of their own.
 */
export const LEGAL_URLS = {
  privacy: process.env.EXPO_PUBLIC_PRIVACY_URL ?? `${CLOUD.syncApiUrl}/legal/privacy`,
  terms: process.env.EXPO_PUBLIC_TERMS_URL ?? `${CLOUD.syncApiUrl}/legal/terms`,
} as const;

export type LegalDoc = keyof typeof LEGAL_URLS;
