import * as SplashScreen from 'expo-splash-screen';

/**
 * Keeps the native launch screen up until the database is migrated and the fonts are loaded, so
 * the first frame the user sees is the real app (no spinner, no font swap). Imported once by the
 * root layout, before anything renders.
 */
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Never trap the user behind the launch screen, whatever stalls. */
const MAX_HOLD_MS = 4000;

let hidden = false;

export function hideSplash(): void {
  if (hidden) return;
  hidden = true;
  void SplashScreen.hideAsync().catch(() => undefined);
}

setTimeout(hideSplash, MAX_HOLD_MS);
