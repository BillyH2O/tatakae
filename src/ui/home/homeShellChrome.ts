/** In-memory home shell preferences mirrored from `app_state` for instant UI (e.g. background image). */

let landscapeUri: string | null = null;
let soundOn = true;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function homeLandscapeUri(): string | null {
  return landscapeUri;
}

export function setHomeLandscapeUri(uri: string | null): void {
  if (landscapeUri === uri) return;
  landscapeUri = uri;
  notify();
}

export function homeSoundOn(): boolean {
  return soundOn;
}

export function setHomeSoundOn(on: boolean): void {
  if (soundOn === on) return;
  soundOn = on;
  notify();
}

export function subscribeHomeShell(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
