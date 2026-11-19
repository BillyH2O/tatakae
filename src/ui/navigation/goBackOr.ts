import type { Href } from 'expo-router';

/** The part of `useRouter()` this helper needs. */
export interface BackRouter {
  canGoBack(): boolean;
  back(): void;
  replace(href: Href): void;
}

/**
 * Goes back when there is a screen to go back to, otherwise opens `fallback` (a deep link, a web
 * reload or a notification opens a screen with nothing under it, and a bare `router.back()` then
 * does nothing and leaves the player stuck on a form they already saved).
 */
export function goBackOr(router: BackRouter, fallback: Href): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
