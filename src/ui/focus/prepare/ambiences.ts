import { PRODUCT } from '../../../config/product';

export type AmbienceId = (typeof PRODUCT.ambiences.tracks)[number]['id'];

export const AMBIENCE_TRACKS = PRODUCT.ambiences.tracks;

export const DEFAULT_AMBIENCE_ID: AmbienceId = AMBIENCE_TRACKS[0]?.id ?? 'forest_wind';

const AMBIENCE_ID_SET = new Set<string>(AMBIENCE_TRACKS.map((track) => track.id));

export function isAmbienceId(value: string): value is AmbienceId {
  return AMBIENCE_ID_SET.has(value);
}

export function ambienceById(id: AmbienceId) {
  return AMBIENCE_TRACKS.find((track) => track.id === id);
}
