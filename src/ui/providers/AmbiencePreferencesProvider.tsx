import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { PRODUCT } from '../../config/product';
import { appStateRepo } from '../../db/repositories/keyValue';
import { useDb } from '../../hooks/useDb';
import { parseAmbienceVolume } from '../../services/ambientPlayback';
import { systemClock } from '../../services/clock';
import {
  DEFAULT_AMBIENCE_ID,
  isAmbienceId,
  type AmbienceId,
} from '../focus/prepare/ambiences';
import { prepareAmbientState, setPrepareAmbientState } from '../focus/sessionChrome';
import {
  DEFAULT_EFFECTS_VOLUME,
  parseEffectsVolume,
  setEffectsEnabled,
  setEffectsVolume as applyEffectsVolume,
} from '../audio/effectSettings';

interface AmbiencePreferencesValue {
  ready: boolean;
  ambienceId: AmbienceId;
  volume: number;
  setAmbienceId: (id: AmbienceId) => void;
  setVolume: (volume: number) => void;
  effectsOn: boolean;
  effectsVolume: number;
  setEffectsOn: (on: boolean) => void;
  setEffectsVolume: (volume: number) => void;
}

const AmbiencePreferencesContext = createContext<AmbiencePreferencesValue>({
  ready: false,
  ambienceId: DEFAULT_AMBIENCE_ID,
  volume: PRODUCT.ambiences.defaultVolume,
  setAmbienceId: () => undefined,
  setVolume: () => undefined,
  effectsOn: true,
  effectsVolume: DEFAULT_EFFECTS_VOLUME,
  setEffectsOn: () => undefined,
  setEffectsVolume: () => undefined,
});

export function AmbiencePreferencesProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [ready, setReady] = useState(false);
  const [ambienceId, setAmbienceIdState] = useState<AmbienceId>(DEFAULT_AMBIENCE_ID);
  const [volume, setVolumeState] = useState<number>(PRODUCT.ambiences.defaultVolume);

  const [effectsOn, setEffectsOnState] = useState(true);
  const [effectsVolume, setEffectsVolumeState] = useState(DEFAULT_EFFECTS_VOLUME);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [savedId, savedVolume, savedEffectsOn, savedEffectsVolume] = await Promise.all([
        appStateRepo.get<string | null>(db, APP_STATE_KEYS.defaultAmbienceId),
        appStateRepo.get<number | null>(db, APP_STATE_KEYS.defaultAmbienceVolume),
        appStateRepo.get<boolean | null>(db, APP_STATE_KEYS.effectsEnabled),
        appStateRepo.get<number | null>(db, APP_STATE_KEYS.effectsVolume),
      ]);
      if (cancelled) return;
      const resolvedEffectsVolume = parseEffectsVolume(savedEffectsVolume);
      setEffectsEnabled(savedEffectsOn !== false);
      applyEffectsVolume(resolvedEffectsVolume);
      setEffectsOnState(savedEffectsOn !== false);
      setEffectsVolumeState(resolvedEffectsVolume);
      if (typeof savedId === 'string' && isAmbienceId(savedId)) {
        setAmbienceIdState(savedId);
      }
      setVolumeState(parseAmbienceVolume(savedVolume));
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [db]);

  const setAmbienceId = useCallback(
    (id: AmbienceId) => {
      setAmbienceIdState(id);
      const prepare = prepareAmbientState();
      setPrepareAmbientState(prepare.musicOn, id);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.defaultAmbienceId, id, systemClock.now());
      });
    },
    [db],
  );

  const setVolume = useCallback(
    (next: number) => {
      const clamped = parseAmbienceVolume(next);
      setVolumeState(clamped);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.defaultAmbienceVolume, clamped, systemClock.now());
      });
    },
    [db],
  );

  const setEffectsOn = useCallback(
    (on: boolean) => {
      setEffectsEnabled(on);
      setEffectsOnState(on);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.effectsEnabled, on, systemClock.now());
      });
    },
    [db],
  );

  const setEffectsVolume = useCallback(
    (next: number) => {
      const clamped = parseEffectsVolume(next);
      applyEffectsVolume(clamped);
      setEffectsVolumeState(clamped);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.effectsVolume, clamped, systemClock.now());
      });
    },
    [db],
  );

  const value = useMemo(
    () => ({
      ready,
      ambienceId,
      volume,
      setAmbienceId,
      setVolume,
      effectsOn,
      effectsVolume,
      setEffectsOn,
      setEffectsVolume,
    }),
    [ambienceId, effectsOn, effectsVolume, ready, setAmbienceId, setEffectsOn, setEffectsVolume, setVolume, volume],
  );

  return (
    <AmbiencePreferencesContext.Provider value={value}>{children}</AmbiencePreferencesContext.Provider>
  );
}

/** Shared default ambient track and volume (settings + app-wide playback). */
export function useDefaultAmbience(): AmbiencePreferencesValue {
  return useContext(AmbiencePreferencesContext);
}
