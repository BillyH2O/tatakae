/** In-memory UI sound-effect preferences (mirrored from `app_state` by the preferences provider). */
export const DEFAULT_EFFECTS_VOLUME = 0.85;

let enabled = true;
let volume = DEFAULT_EFFECTS_VOLUME;

export function parseEffectsVolume(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return DEFAULT_EFFECTS_VOLUME;
  return Math.min(1, Math.max(0, raw));
}

export function effectsEnabled(): boolean {
  return enabled;
}

export function effectsVolume(): number {
  return volume;
}

export function setEffectsEnabled(on: boolean): void {
  enabled = on;
}

export function setEffectsVolume(next: number): void {
  volume = parseEffectsVolume(next);
}
