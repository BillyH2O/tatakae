import type { AmbienceId } from '../focus/prepare/ambiences';

export type AmbienceAudioSource = number;

const FOREST_WIND = require('../../../assets/song/ambiant/Forest-wind-in-the-trees(chosic.com).mp3');
const RIVER_STREAM = require('../../../assets/song/ambiant/cagancelik__river-stream-subtle-slow-gentle(chosic.com).mp3');
const BIRDS_SINGING = require('../../../assets/song/ambiant/dcpoke__birds-singing-03(chosic.com).mp3');
const FROGS_AND_BIRDS = require('../../../assets/song/ambiant/nikitralala__frogs-and-birds(chosic.com).mp3');
const COUNTRYSIDE = require('../../../assets/song/ambiant/Countryside(chosic.com).mp3');
const UNDERWATER = require('../../../assets/song/ambiant/Underwater-(SoundEffectsFactory.com)_.mp3');
const WIND_STORM = require('../../../assets/song/ambiant/Wind Storm Ambience-(SoundEffectsFactory.com)_.mp3');

export const ambienceAudio: Record<AmbienceId, AmbienceAudioSource> = {
  forest_wind: FOREST_WIND,
  river_stream: RIVER_STREAM,
  birds_singing: BIRDS_SINGING,
  frogs_and_birds: FROGS_AND_BIRDS,
  countryside: COUNTRYSIDE,
  underwater: UNDERWATER,
  wind_storm: WIND_STORM,
};

export function audioForAmbience(id: AmbienceId): AmbienceAudioSource | null {
  return ambienceAudio[id] ?? null;
}
