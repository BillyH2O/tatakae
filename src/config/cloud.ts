/**
 * Optional cloud sync endpoints (Neon project "tatakae", production branch). Public URLs: they ship
 * in the app bundle anyway. `EXPO_PUBLIC_*` overrides them, e.g. to point at a Neon dev branch.
 */
export const CLOUD = {
  authUrl:
    process.env.EXPO_PUBLIC_NEON_AUTH_URL ??
    'https://ep-tiny-butterfly-b53m2ke6.neonauth.c-7.us-east-2.aws.neon.tech/neondb/auth',
  syncApiUrl:
    process.env.EXPO_PUBLIC_SYNC_API_URL ?? 'https://br-broad-dawn-b538ye1u-sync.compute.c-7.us-east-2.aws.neon.tech',
} as const;
