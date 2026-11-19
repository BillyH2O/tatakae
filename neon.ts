// Neon backend for the optional cloud sync (the app stays offline-first on SQLite).
// Apply with `neon deploy`. Server schema lives in server/db/migrations/.
import { defineConfig } from '@neon/config/v1';

/** The listed variables that are set (non-empty) in the deploy environment. */
function definedEnv(keys: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    keys.flatMap((key) => {
      const value = process.env[key]?.trim();
      return value ? [[key, value]] : [];
    }),
  );
}

export default defineConfig({
  auth: true,
  functions: {
    sync: {
      name: 'tatakae sync api',
      source: 'server/api/src/index.ts',
      // Read from the local .env at deploy time; a variable left unset or empty is not sent.
      // Legal: publisher on /legal/privacy and /legal/terms (missing name/email shows "[to fill]").
      env: definedEnv([
        'LEGAL_PUBLISHER_NAME',
        'LEGAL_PUBLISHER_ADDRESS',
        'LEGAL_CONTACT_EMAIL',
        // Support form mail (Resend) and event-quest admins.
        'RESEND_API_KEY',
        'SUPPORT_EMAIL',
        'SUPPORT_FROM_EMAIL',
        'ADMIN_EMAILS',
        'ADMIN_USER_IDS',
      ]),
    },
  },
});
