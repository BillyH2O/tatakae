import { useSyncExternalStore } from 'react';

import { touchAmbientPlayback } from '../../../services/ambientPlayback';
import { EnvironmentSelector } from '../prepare/EnvironmentSelector';
import {
  focusMapId,
  sessionAmbienceId,
  sessionMusicOn,
  setFocusMapId,
  setSessionAmbienceId,
  setSessionMusicOn,
  subscribeFocusMap,
  subscribeSessionMusic,
} from '../sessionChrome';

/** Session menu: the same environment picker as the setup screen, bound to the running session. */
export function SessionAmbiencePanel() {
  const mapId = useSyncExternalStore(subscribeFocusMap, focusMapId, focusMapId);
  const musicOn = useSyncExternalStore(subscribeSessionMusic, sessionMusicOn, sessionMusicOn);
  const ambienceId = useSyncExternalStore(subscribeSessionMusic, sessionAmbienceId, sessionAmbienceId);

  return (
    <EnvironmentSelector
      value={mapId}
      onChange={setFocusMapId}
      musicEnabled={musicOn}
      onMusicEnabledChange={(on) => {
        setSessionMusicOn(on);
        if (on) void touchAmbientPlayback();
      }}
      ambienceId={ambienceId}
      onAmbienceChange={(id) => {
        setSessionAmbienceId(id);
        void touchAmbientPlayback();
      }}
    />
  );
}
