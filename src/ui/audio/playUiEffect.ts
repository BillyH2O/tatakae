import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { effectPalette, type EffectId } from './effectPalette';
import { effectsEnabled, effectsVolume } from './effectSettings';

const players = new Map<EffectId, AudioPlayer>();
let audioModeReady = false;

async function ensureAudioMode(): Promise<void> {
  if (audioModeReady) return;
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: 'mixWithOthers',
  });
  audioModeReady = true;
}

function playerFor(id: EffectId): AudioPlayer {
  const existing = players.get(id);
  if (existing) return existing;
  const created = createAudioPlayer(effectPalette.tracks[id]);
  created.volume = effectPalette.volume;
  players.set(id, created);
  return created;
}

/** Plays one UI effect from the start. Safe to call on every press. */
/** `gain` (0-1) softens this one play, e.g. the onboarding's Continue. */
export function playUiEffect(id: EffectId, gain = 1): void {
  if (!effectsEnabled() || effectsVolume() <= 0) return;
  void (async () => {
    try {
      await ensureAudioMode();
      const player = playerFor(id);
      player.volume = effectPalette.volume * effectsVolume() * gain;
      await player.seekTo(0);
      player.play();
    } catch {
      // A missing clip or a blocked autoplay must not break the press.
    }
  })();
}

export function effectForButtonVariant(variant: 'primary' | 'ghost' | 'danger'): EffectId {
  if (variant === 'danger') return 'cancel';
  if (variant === 'ghost') return 'button';
  return 'confirm';
}

export function effectForHolographicTone(tone: 'background' | 'active' | 'danger'): EffectId {
  if (tone === 'danger') return 'cancel';
  if (tone === 'active') return 'confirm';
  return 'button';
}
