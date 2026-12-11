import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';

import { effectsEnabled, effectsVolume } from './effectSettings';

/** Sounds of the onboarding run (clips in `assets/song/onboarding`). */
const tracks = {
  /** Moving on to the next stage. */
  nextPage: require('../../../assets/song/onboarding/next-page.mp3'),
  /** Going back. */
  paper: require('../../../assets/song/onboarding/paper-swipe.mp3'),
  /** The forge's checklist filling. */
  progress: require('../../../assets/song/onboarding/progress-bar.mp3'),
  /** The guide typing its question. Looped until the line is out: long lines outlast the clip. */
  typing: require('../../../assets/song/onboarding/typing.mp3'),
  /** The plan revealed, the oath sealed. */
  treasure: require('../../../assets/song/onboarding/treasure.mp3'),
  /** The oath and the offer opening. */
  elegant: require('../../../assets/song/onboarding/elegant-magic.mp3'),
  /** The first question, the realms. */
  mystical: require('../../../assets/song/onboarding/mystical.mp3'),
  /** The end of the run: rises under the countdown, hits as the screen switches off. */
  endOnboard: require('../../../assets/song/onboarding/end-onboard.mp3'),
  /** An old TV switching off ("TV Off (short)" by snakebarney, Freesound 138115, CC0). */
  tvOff: require('../../../assets/song/onboarding/tv-off.mp3'),
} as const;

export type OnboardingSoundId = keyof typeof tracks;

const VOLUME = 0.8;
/** Sounds that repeat until `stopOnboardingSound` cuts them, however long the animation runs. */
const LOOPED: ReadonlySet<OnboardingSoundId> = new Set<OnboardingSoundId>(['typing']);
const players = new Map<OnboardingSoundId, AudioPlayer>();
let audioModeReady = false;

async function ensureAudioMode(): Promise<void> {
  if (audioModeReady) return;
  await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' });
  audioModeReady = true;
}

function playerFor(id: OnboardingSoundId): AudioPlayer {
  const existing = players.get(id);
  if (existing) return existing;
  const created = createAudioPlayer(tracks[id]);
  created.loop = LOOPED.has(id);
  players.set(id, created);
  return created;
}

/** Plays one onboarding sound from the start; follows the app's effects switch and volume. */
/** `gain` (0-1) softens this one play, for a clip mastered louder than the others. */
export function playOnboardingSound(id: OnboardingSoundId, gain = 1): void {
  if (!effectsEnabled() || effectsVolume() <= 0) return;
  void (async () => {
    try {
      await ensureAudioMode();
      const player = playerFor(id);
      player.volume = VOLUME * effectsVolume() * gain;
      await player.seekTo(0);
      player.play();
    } catch {
      // A missing clip or a blocked autoplay must not break the run.
    }
  })();
}

/** Cuts a sound short (the typing, once the line is out). */
export function stopOnboardingSound(id: OnboardingSoundId): void {
  try {
    players.get(id)?.pause();
  } catch {
    // Nothing to stop.
  }
}

const AMBIENCE_VOLUME = 0.75;
let ambience: AudioPlayer | null = null;
/** Whether the run still wants its hum: a stop that lands before the player is built wins. */
let ambienceWanted = false;

/** The server-room hum under the whole run, looped and low; follows the effects switch. */
export function startOnboardingAmbience(): void {
  if (!effectsEnabled() || effectsVolume() <= 0 || ambience) return;
  ambienceWanted = true;
  void (async () => {
    try {
      await ensureAudioMode();
      if (ambience || !ambienceWanted) return;
      const player = createAudioPlayer(require('../../../assets/song/onboarding/server-room.mp3'));
      player.loop = true;
      player.volume = AMBIENCE_VOLUME * effectsVolume();
      ambience = player;
      player.play();
      resumeOnFirstTouch();
    } catch {
      ambience = null;
    }
  })();
}

/** On the web a browser refuses sound before a gesture: the hum starts at the first touch instead. */
function resumeOnFirstTouch(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const resume = () => {
    document.removeEventListener('pointerdown', resume);
    document.removeEventListener('keydown', resume);
    try {
      if (ambienceWanted) ambience?.play();
    } catch {
      // Still blocked.
    }
  };
  document.addEventListener('pointerdown', resume);
  document.addEventListener('keydown', resume);
}

export function stopOnboardingAmbience(): void {
  ambienceWanted = false;
  const player = ambience;
  ambience = null;
  try {
    player?.pause();
    player?.remove();
  } catch {
    // Already gone.
  }
}

/** The run's own music switch, apart from the app's sound setting; on at each new run. */
let musicOn = true;
const musicListeners = new Set<() => void>();

export function onboardingMusicOn(): boolean {
  return musicOn;
}

export function setOnboardingMusicOn(on: boolean): void {
  if (musicOn === on) return;
  musicOn = on;
  musicListeners.forEach((listener) => listener());
}

export function subscribeOnboardingMusic(listener: () => void): () => void {
  musicListeners.add(listener);
  return () => musicListeners.delete(listener);
}
