import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { PRODUCT } from '../config/product';
import { audioForAmbience } from '../ui/audio/ambienceArt';
import type { AmbienceId } from '../ui/focus/prepare/ambiences';

let player: AudioPlayer | null = null;
let loadedId: AmbienceId | null = null;
let audioModeReady = false;
let lastSyncOpts: { playing: boolean; ambienceId: AmbienceId; volume: number } | null = null;

export function parseAmbienceVolume(raw: unknown): number {
  const fallback = PRODUCT.ambiences.defaultVolume;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.min(1, Math.max(0, raw));
}

async function ensureAudioMode(): Promise<void> {
  if (audioModeReady) return;
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: 'mixWithOthers',
  });
  audioModeReady = true;
}

function getPlayer(): AudioPlayer {
  if (!player) {
    player = createAudioPlayer(null, { allowsExternalPlayback: false });
    player.loop = true;
  }
  return player;
}

export async function syncAmbientPlayback(opts: {
  playing: boolean;
  ambienceId: AmbienceId;
  volume: number;
}): Promise<void> {
  lastSyncOpts = opts;
  await ensureAudioMode();
  const audio = getPlayer();
  audio.volume = parseAmbienceVolume(opts.volume);

  if (!opts.playing) {
    audio.pause();
    return;
  }

  const source = audioForAmbience(opts.ambienceId);
  if (source === null) {
    audio.pause();
    return;
  }

  if (loadedId !== opts.ambienceId) {
    audio.replace(source);
    loadedId = opts.ambienceId;
    audio.loop = true;
  } else if (!audio.playing) {
    audio.replace(source);
    audio.loop = true;
  }

  audio.play();
}

/** Pause or resume the current loop from a user gesture (home sound button, settings toggle). */
export function applyAmbientUserSound(on: boolean): void {
  if (!lastSyncOpts) return;
  void syncAmbientPlayback({ ...lastSyncOpts, playing: on });
}
export async function touchAmbientPlayback(): Promise<void> {
  if (!lastSyncOpts?.playing) return;
  await syncAmbientPlayback(lastSyncOpts);
}

export function stopAmbientPlayback(): void {
  lastSyncOpts = lastSyncOpts ? { ...lastSyncOpts, playing: false } : null;
  loadedId = null;
  player?.pause();
}

export function clearAmbientPlayback(): void {
  lastSyncOpts = null;
  loadedId = null;
  player?.pause();
}
