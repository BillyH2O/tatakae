import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { appStateRepo } from '../../db/repositories/keyValue';
import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';
import { applyAmbientUserSound } from '../../services/ambientPlayback';
import { homeSoundOn, setHomeLandscapeUri, setHomeSoundOn, subscribeHomeShell } from './homeShellChrome';

export type HomeDockWash = 'solid' | 'flow';
/** `system`: Home drawn in the onboarding's System windows. */
export type HomeDisplayMode = 'classic' | 'system';
/** System view of Home switched off for now: Home stays classic and the toggle is hidden. */
export const HOME_SYSTEM_VIEW_ENABLED = false;

function parseDockWash(value: unknown): HomeDockWash {
  if (value === 'solid') return 'solid';
  if (value === 'flow') return 'flow';
  return 'flow';
}

/** Loads and persists home background, sound toggle, dock wash and display mode. */
export function useHomeShellSettings(): {
  ready: boolean;
  flowWash: boolean;
  setFlowWash: (flow: boolean) => void;
  soundOn: boolean;
  toggleSound: () => void;
  displayMode: HomeDisplayMode;
  toggleDisplayMode: () => void;
  setLandscapeUri: (uri: string | null) => void;
} {
  const db = useDb();
  const [ready, setReady] = useState(false);
  const [flowWash, setFlowWashState] = useState(true);
  const [displayMode, setDisplayMode] = useState<HomeDisplayMode>('classic');
  // Shared store, so every caller (header, home toolbar, settings) shows the same state.
  const soundOn = useSyncExternalStore(subscribeHomeShell, homeSoundOn, homeSoundOn);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [uri, sound, wash, mode] = await Promise.all([
        appStateRepo.get<string | null>(db, APP_STATE_KEYS.homeLandscapeUri),
        appStateRepo.get<boolean | null>(db, APP_STATE_KEYS.homeSoundEnabled),
        appStateRepo.get<HomeDockWash | null>(db, APP_STATE_KEYS.homeDockWash),
        appStateRepo.get<HomeDisplayMode | null>(db, APP_STATE_KEYS.homeDisplayMode),
      ]);
      if (cancelled) return;
      const resolvedUri = typeof uri === 'string' && uri.length > 0 ? uri : null;
      setHomeLandscapeUri(resolvedUri);
      const resolvedSound = sound !== false;
      setHomeSoundOn(resolvedSound);
      const resolvedFlow = parseDockWash(wash) === 'flow';
      setFlowWashState(resolvedFlow);
      setDisplayMode(HOME_SYSTEM_VIEW_ENABLED && mode === 'system' ? 'system' : 'classic');
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [db]);

  const persistLandscape = useCallback(
    (uri: string | null) => {
      setHomeLandscapeUri(uri);
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.homeLandscapeUri, uri, systemClock.now());
      });
    },
    [db],
  );

  const setFlowWash = useCallback(
    (flow: boolean) => {
      setFlowWashState(flow);
      void db.transaction(async (tx) => {
        await appStateRepo.set(
          tx,
          APP_STATE_KEYS.homeDockWash,
          flow ? 'flow' : 'solid',
          systemClock.now(),
        );
      });
    },
    [db],
  );

  const toggleSound = useCallback(() => {
    const next = !homeSoundOn();
    setHomeSoundOn(next);
    applyAmbientUserSound(next);
    void db.transaction(async (tx) => {
      await appStateRepo.set(tx, APP_STATE_KEYS.homeSoundEnabled, next, systemClock.now());
    });
  }, [db]);

  const toggleDisplayMode = useCallback(() => {
    setDisplayMode((current) => {
      const next: HomeDisplayMode = current === 'system' ? 'classic' : 'system';
      void db.transaction(async (tx) => {
        await appStateRepo.set(tx, APP_STATE_KEYS.homeDisplayMode, next, systemClock.now());
      });
      return next;
    });
  }, [db]);

  return {
    ready,
    displayMode,
    toggleDisplayMode,
    flowWash,
    setFlowWash,
    soundOn,
    toggleSound,
    setLandscapeUri: persistLandscape,
  };
}
