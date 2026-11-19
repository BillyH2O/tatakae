import type { ImageSource } from 'expo-image';

import type { TrainingFeatureId, TrainingIconName } from './catalog';

/** Training as a place: one illustrated village, each feature under its landmark. */
export const trainingWorldArt = require('../../../assets/images/training/world.webp') as ImageSource;

/** Pixel size of the art; every position below is a fraction of it. */
export const TRAINING_WORLD_SIZE = { width: 941, height: 1672 } as const;

/** A point on the art, 0..1 of its width (x) and height (y). */
export interface WorldPoint {
  x: number;
  y: number;
}

export interface TrainingWorldSpot extends WorldPoint {
  id: TrainingFeatureId;
  icon: TrainingIconName;
}

/** Cards: x is the card center, y its top, just below the landmark. */
export const trainingWorldSpots: readonly TrainingWorldSpot[] = [
  { id: 'competence', icon: 'map-outline', x: 0.3, y: 0.335 },
  { id: 'pomodoro', icon: 'timer-sand', x: 0.71, y: 0.335 },
  { id: 'appBlocker', icon: 'shield-outline', x: 0.845, y: 0.525 },
  { id: 'journal', icon: 'notebook-outline', x: 0.21, y: 0.72 },
  { id: 'quests', icon: 'script-text-outline', x: 0.78, y: 0.765 },
];

// --- Living layer -----------------------------------------------------------------------------

/** Light colours sampled from the art. */
export const WORLD_LIGHT = {
  crystal: '#7FE3FF',
  warm: '#FFB347',
  gold: '#FFD86B',
  shield: '#6FD8FF',
} as const;

export type WorldLight = keyof typeof WORLD_LIGHT;

/** A soft light that breathes: `size` is its diameter as a fraction of the art width. */
export interface WorldGlow extends WorldPoint {
  size: number;
  light: WorldLight;
  /** Opacity range of one breath. */
  min: number;
  max: number;
  /** Length of one breath, ms. */
  period: number;
  delay?: number;
  /** Height as a fraction of the art height, for a wide oval light over a whole surface. */
  height?: number;
  /** No white core: an even wash instead of a point of light. */
  wash?: boolean;
}

const crystal = (x: number, y: number, delay: number): WorldGlow => ({
  x,
  y,
  size: 0.07,
  light: 'crystal',
  min: 0.25,
  max: 0.8,
  period: 2600,
  delay,
});

const lantern = (x: number, y: number, delay: number): WorldGlow => ({
  x,
  y,
  size: 0.08,
  light: 'warm',
  min: 0.45,
  max: 0.85,
  period: 900,
  delay,
});

/** Always on: tree crystals, rune stone, lanterns and windows. */
export const worldAmbientGlows: readonly WorldGlow[] = [
  crystal(0.16, 0.18, 0),
  crystal(0.2, 0.205, 700),
  crystal(0.235, 0.235, 1400),
  crystal(0.27, 0.16, 300),
  crystal(0.37, 0.195, 1100),
  crystal(0.405, 0.215, 1800),
  crystal(0.205, 0.29, 500),
  lantern(0.39, 0.84, 0),
  lantern(0.625, 0.84, 400),
  lantern(0.67, 0.29, 200),
  lantern(0.76, 0.29, 650),
  lantern(0.04, 0.405, 300),
  lantern(0.04, 0.52, 800),
  lantern(0.08, 0.83, 100),
];

/** Landmarks whose light follows what the user did. */
export const worldLandmarks = {
  hourglass: { x: 0.78, y: 0.185 },
  door: { x: 0.715, y: 0.29 },
  centralCrystal: { x: 0.51, y: 0.45 },
  robotCore: { x: 0.845, y: 0.47 },
  /** Shield bubble: center, width as a fraction of the art width, height of its height. */
  robotShield: { x: 0.845, y: 0.455, width: 0.22, height: 0.13 },
  book: { x: 0.205, y: 0.655 },
  bookGem: { x: 0.225, y: 0.695 },
  /** Panel of parchments on the quest board: center, width (of the art width), height (of its height). */
  boardSheets: { x: 0.755, y: 0.7, width: 0.2, height: 0.065 },
  boardLanterns: [
    { x: 0.66, y: 0.71 },
    { x: 0.905, y: 0.735 },
  ],
} as const;

/** Fireflies drifting up from the grass. */
export const worldFireflies: readonly (WorldPoint & { period: number; delay: number })[] = [
  { x: 0.12, y: 0.62, period: 7000, delay: 0 },
  { x: 0.33, y: 0.42, period: 8200, delay: 1500 },
  { x: 0.6, y: 0.58, period: 6400, delay: 800 },
  { x: 0.7, y: 0.42, period: 7600, delay: 3000 },
  { x: 0.92, y: 0.6, period: 6900, delay: 2200 },
  { x: 0.45, y: 0.8, period: 8800, delay: 400 },
  { x: 0.18, y: 0.88, period: 7300, delay: 2600 },
  { x: 0.82, y: 0.88, period: 8000, delay: 1200 },
  { x: 0.55, y: 0.3, period: 7100, delay: 3600 },
  { x: 0.08, y: 0.3, period: 7700, delay: 1900 },
];
