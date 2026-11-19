import { useSyncExternalStore } from 'react';

import { PRODUCT } from '../../config/product';

/**
 * Which onboarding run `/onboarding` plays:
 * - `classic`: the original run (feature screens, then the questions);
 * - `v2`: the short run told as a chat with the guide, ending on a first focus session;
 * - `v3`: the hero first, each feature shown on the player's own answers, then the trial offer;
 * - `v4`: the merged run (v2's timer hook and first fight, v3's features on the answers, the classic art);
 * - `v5`: the System run (the player is chosen, registered, gets a daily quest, then awakens at level 1).
 * - `v6`: the System run told as one living chat (streamed lines, art scanned in and out, windows for the big moments).
 * - `v7`: the System guide (one big line at a time, the emblem travels on screen and reacts to each answer), with the v6 pictures: art up top, answers at the bottom.
 * - `v8`: the System guide with the illustrations scanned in behind the System's words.
 * - `v9`: the System guide with art on its story beats only; questions and the tour stay plain.
 * - `v10`: the System guide with its own picture for every line, as a band up top (as in v6).
 * Kept for the session (like the question layout) so the admin can compare them.
 */
export type OnboardingVersion = typeof PRODUCT.onboarding.version;

export const ONBOARDING_VERSIONS: readonly OnboardingVersion[] = ['classic', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10'];

/** `?v=2`, `?v=v2`, `?v=1` / `?v=classic`; null for anything else. */
export function parseOnboardingVersionParam(raw: string | undefined): OnboardingVersion | null {
  if (!raw) return null;
  if (raw === '1' || raw === 'classic') return 'classic';
  const named = (/^\d+$/.test(raw) ? `v${raw}` : raw) as OnboardingVersion;
  return ONBOARDING_VERSIONS.includes(named) && named !== 'classic' ? named : null;
}

export type OnboardingRunAccess =
  /** The admin answer is on its way and the URL asks for a test run: show nothing yet. */
  | { kind: 'wait' }
  /** Test parameters from someone who may not use them: reopen the plain onboarding. */
  | { kind: 'strip' }
  | { kind: 'run'; version: OnboardingVersion };

/**
 * Which run `/onboarding` plays. The test variants, the `?v=` override and the `?preview=1` mode
 * (nothing saved) are for admins and dev builds only: a store build reached by a deep link such as
 * `tatakae://onboarding?v=3` still plays the shipped run (`PRODUCT.onboarding.version`).
 */
export function onboardingRunAccess(input: {
  versionParam: string | undefined;
  preview: boolean;
  /** The run picked in the admin menu or the playground (this session only). */
  picked: OnboardingVersion;
  /** `__DEV__`, or the signed-in account is an admin; null while the server answers. */
  devTools: boolean | null;
  shipped?: OnboardingVersion;
}): OnboardingRunAccess {
  const shipped = input.shipped ?? PRODUCT.onboarding.version;
  const asksForTest = input.preview || input.versionParam !== undefined;
  if (input.devTools === true) {
    return { kind: 'run', version: parseOnboardingVersionParam(input.versionParam) ?? input.picked };
  }
  if (asksForTest) return input.devTools === null ? { kind: 'wait' } : { kind: 'strip' };
  return { kind: 'run', version: shipped };
}

let current: OnboardingVersion = PRODUCT.onboarding.version;
const listeners = new Set<() => void>();

export function setOnboardingVersion(next: OnboardingVersion): void {
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
}

export function useOnboardingVersion(): [OnboardingVersion, (next: OnboardingVersion) => void] {
  const version = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
  return [version, setOnboardingVersion];
}
