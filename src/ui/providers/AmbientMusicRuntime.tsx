import { usePathname } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { useActiveSession } from '../../hooks/useActiveSession';
import { useQuery } from '../../hooks/useQuery';
import {
  parseAmbienceVolume,
  stopAmbientPlayback,
  syncAmbientPlayback,
} from '../../services/ambientPlayback';
import { getActiveBreak } from '../../services/sessionService';
import { useDefaultAmbience } from '../audio/useDefaultAmbience';
import { homeSoundOn, subscribeHomeShell } from '../home/homeShellChrome';
import { DEFAULT_AMBIENCE_ID, type AmbienceId } from '../focus/prepare/ambiences';
import {
  prepareAmbientState,
  sessionAmbienceId,
  sessionMusicOn,
  subscribePrepareAmbient,
  subscribeSessionMusic,
} from '../focus/sessionChrome';

function isFocusPath(pathname: string): boolean {
  return pathname === '/focus' || pathname.startsWith('/focus/');
}

function isOnboardingPath(pathname: string): boolean {
  return pathname === '/onboarding' || pathname.startsWith('/onboarding/');
}

/** App-wide looping ambient audio (settings track + volume); focus screen can mute for one session. */
export function AmbientMusicRuntime() {
  const pathname = usePathname();
  const onFocus = isFocusPath(pathname);
  const active = useActiveSession().data;
  const activeBreak = useQuery(['sessions'], getActiveBreak).data;
  const { ambienceId: savedId, volume, ready } = useDefaultAmbience();
  const soundOn = useSyncExternalStore(subscribeHomeShell, homeSoundOn, () => true);
  const [rev, setRev] = useState(0);

  useEffect(() => subscribePrepareAmbient(() => setRev((n) => n + 1)), []);
  useEffect(() => subscribeSessionMusic(() => setRev((n) => n + 1)), []);

  useEffect(() => {
    if (!soundOn) {
      void syncAmbientPlayback({
        playing: false,
        ambienceId: ready ? savedId : DEFAULT_AMBIENCE_ID,
        volume: parseAmbienceVolume(ready ? volume : undefined),
      });
      return;
    }

    if (isOnboardingPath(pathname)) {
      stopAmbientPlayback();
      return;
    }

    const defaultId: AmbienceId = ready ? savedId : DEFAULT_AMBIENCE_ID;
    const resolvedVolume = parseAmbienceVolume(ready ? volume : undefined);

    if (resolvedVolume <= 0) {
      stopAmbientPlayback();
      return;
    }

    let playing = true;
    let trackId = defaultId;

    if (onFocus && !activeBreak && active !== undefined) {
      const running = active !== null;
      if (running) {
        playing = sessionMusicOn();
        trackId = sessionAmbienceId();
      } else {
        const prepare = prepareAmbientState();
        playing = prepare.musicOn;
        trackId = prepare.ambienceId;
      }
    }

    void syncAmbientPlayback({
      playing,
      ambienceId: trackId,
      volume: resolvedVolume,
    });
  }, [active, activeBreak, onFocus, pathname, ready, rev, savedId, soundOn, volume]);

  return null;
}
