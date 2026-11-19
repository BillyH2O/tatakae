/**
 * The profile is saved before the last onboarding screens, so closing the app there loses nothing.
 * While this hold is on, `ProfileGate` leaves those screens in place. It lives in memory on purpose:
 * after a restart the hold is gone and the saved profile opens the app normally.
 */
let held = false;

export function holdOnboardingRun(): void {
  held = true;
}

export function releaseOnboardingRun(): void {
  held = false;
}

export function isOnboardingRunHeld(): boolean {
  return held;
}
