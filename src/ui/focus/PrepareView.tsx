import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { listCategories } from '../../db/repositories';
import { currentRound, samePlan } from '../../domain/timer/pomodoroCycle';
import type { Category, SessionMode } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { dataEvents } from '../../services/dataEvents';
import { newId } from '../../services/ids';
import { requestPermissionInContext } from '../../services/notificationService';
import { touchAmbientPlayback } from '../../services/ambientPlayback';
import { endCycle, getPomodoroCycle, startCycleSession } from '../../services/pomodoroService';
import { startSession } from '../../services/sessionService';
import { getTimerSettings } from '../../services/settingsService';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { homeStage, space } from '../theme/tokens';
import { useDefaultAmbience } from '../audio/useDefaultAmbience';
import { type AmbienceId, DEFAULT_AMBIENCE_ID } from './prepare/ambiences';
import { EnvironmentSelector } from './prepare/EnvironmentSelector';
import type { FocusMapId } from './prepare/maps';
import { focusMapId, setFocusMapId, setFocusPrepareBackdrop, setPrepareAmbientState, setSessionAmbienceId, setSessionMusicOn } from './sessionChrome';
import { CategoryThemeSelector } from './prepare/CategoryThemeSelector';
import { DurationSelector, type TimerChoice } from './prepare/DurationSelector';
import { SessionHeader } from './prepare/SessionHeader';

interface Props {
  /** Initial countdown length (e.g. the remaining minutes of a duration habit). */
  minutes?: number;
  /** Category picked up front (e.g. the habit the session was opened from). */
  categoryId?: string;
  /** Theme preview: keep the global focus backdrop and map untouched. */
  preview?: boolean;
}

const NO_CATEGORIES: readonly Category[] = [];

/** RPG session setup: duration, category, ambience, then start. A session is tied to a category only. */
export function PrepareView({ minutes, categoryId: initialCategoryId, preview = false }: Props) {
  const db = useDb();
  const categoryList = useQuery(['categories'], listCategories).data ?? NO_CATEGORIES;

  const [categoryId, setCategoryId] = useState<string | null>(initialCategoryId ?? null);
  const [pickedChoice, setTimerChoice] = useState<TimerChoice | null>(null);
  const cycle = useQuery(['sessions'], getPomodoroCycle).data;
  // The player's saved default (Settings > Session & break), the product default until it loads.
  const savedDefaultMin = useQuery(['settings'], getTimerSettings).data?.defaultFocusMin ?? PRODUCT.timer.defaultFocusMin;
  // A cycle in progress is offered again unless the screen was opened for a given length.
  const timerChoice: TimerChoice =
    pickedChoice ??
    (cycle && minutes === undefined
      ? { mode: 'cycle', plan: cycle.plan }
      : { mode: 'fixed', minutes: minutes ?? savedDefaultMin });
  const [musicEnabled, setMusicEnabled] = useState(true);
  const defaultAmbience = useDefaultAmbience();
  const [sessionAmbienceOverride, setSessionAmbienceOverride] = useState<AmbienceId | null>(null);
  const ambienceId =
    sessionAmbienceOverride ?? (defaultAmbience.ready ? defaultAmbience.ambienceId : DEFAULT_AMBIENCE_ID);
  const [mapId, setMapId] = useState<FocusMapId>(() => focusMapId());
  const [busy, run] = useSingleFlight();

  useEffect(() => {
    if (preview) return;
    setFocusPrepareBackdrop(true);
    return () => setFocusPrepareBackdrop(false);
  }, [preview]);

  useEffect(() => {
    if (preview) return;
    setPrepareAmbientState(musicEnabled, ambienceId);
  }, [preview, musicEnabled, ambienceId]);

  const cycleProgress =
    cycle && timerChoice.mode === 'cycle' && samePlan(cycle.plan, timerChoice.plan) && currentRound(cycle) > 1
      ? { round: currentRound(cycle), rounds: cycle.plan.rounds }
      : null;

  const pickMap = (id: FocusMapId) => {
    setMapId(id);
    if (!preview) setFocusMapId(id);
  };

  const sessionMode: SessionMode = timerChoice.mode === 'free' ? 'stopwatch' : 'countdown';
  const plannedMinutes = timerChoice.mode === 'fixed' ? timerChoice.minutes : null;

  const start = () =>
    run(async () => {
      if (sessionMode === 'countdown') await requestPermissionInContext(db, systemClock);
      const target = {
        categoryId,
        taskId: null,
        habitOccurrenceId: null,
      };
      const result =
        timerChoice.mode === 'cycle'
          ? await startCycleSession(db, systemClock, newId, timerChoice.plan, target)
          : await startSession(db, systemClock, newId, {
              mode: sessionMode,
              plannedSec: sessionMode === 'countdown' && plannedMinutes !== null ? plannedMinutes * 60 : null,
              ...target,
            });
      // A plain session leaves the cycle behind.
      if (result.ok && timerChoice.mode !== 'cycle' && cycle) await endCycle(db, systemClock);
      if (result.ok) {
        setSessionMusicOn(musicEnabled);
        setSessionAmbienceId(ambienceId);
        setFocusMapId(mapId);
        if (musicEnabled) void touchAmbientPlayback();
      }
      else dataEvents.emit('sessions');
    });

  return (
    <View style={styles.scroll}>
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      <SessionHeader />
      <View style={styles.sections}>
        <DurationSelector
          value={timerChoice}
          onChange={setTimerChoice}
          cyclePlanDefault={cycle?.plan}
          cycleProgress={cycleProgress}
          onRestartCycle={
            preview
              ? undefined
              : () => {
                  setTimerChoice(timerChoice);
                  void run(() => endCycle(db, systemClock));
                }
          }
        />
        <CategoryThemeSelector categories={categoryList} value={categoryId} onChange={setCategoryId} />
        <EnvironmentSelector
          value={mapId}
          onChange={pickMap}
          musicEnabled={musicEnabled}
          onMusicEnabledChange={setMusicEnabled}
          ambienceId={ambienceId}
          onAmbienceChange={setSessionAmbienceOverride}
        />
      </View>
    </ScrollView>
      {/* Pinned under the setup: Start stays on screen even on short phones. */}
      <View style={styles.start}>
        <HolographicGameButton
          fullWidth
          tone="active"
          label={en.focus.setup.start}
          accessibilityLabel={en.focus.prepare.start}
          disabled={busy}
          loading={busy}
          onPress={() => {
            if (!preview) void start();
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.md, gap: space.sm, paddingBottom: space.xs },
  sections: { gap: space.sm },
  start: {
    alignSelf: 'stretch',
    marginHorizontal: space.md + homeStage.button.marginHorizontal,
    paddingTop: space.sm,
    paddingBottom: space.md,
  },
});
