/**
 * The end of the onboarding: "The System will begin in 3, 2, 1", the screen switches off like an
 * old monitor, Home is opened in the dark, then the screen switches back on over it.
 * `SystemBootOverlay` (mounted once in the root layout) plays it; `onDark` runs while the screen is
 * black, so the route change underneath is never seen.
 */
type Listener = (onDark: () => void) => void;

let listener: Listener | null = null;

export function registerSystemBoot(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

export function startSystemBoot(onDark: () => void): void {
  if (listener) listener(onDark);
  else onDark();
}
