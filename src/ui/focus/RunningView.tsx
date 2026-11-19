import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { SqlDb } from '../../db/SqlDb';
import { canDiscard, secondsAnchor, timerView } from '../../domain/timer/machine';
import type { ActiveSessionState } from '../../hooks/useActiveSession';
import { useDb } from '../../hooks/useDb';
import { useNow } from '../../hooks/useNow';
import { useQuery } from '../../hooks/useQuery';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en, formatClock, formatTimeOfDay } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { getPomodoroCycle } from '../../services/pomodoroService';
import { finishSession, loadQuestTarget, pauseSession, resumeSession } from '../../services/sessionService';
import { touchAmbientPlayback } from '../../services/ambientPlayback';
import { getTimerSettings } from '../../services/settingsService';
import { playUiEffect } from '../audio/playUiEffect';
import { focusBlockingLabel } from '../blocker/blockerText';
import { useBlockerOverview } from '../blocker/useBlockerOverview';
import { RoundIconButton } from '../components/RoundIconButton';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';
import { ChronoDial } from './running/ChronoDial';
import { ChronoDigits, chronoLine, ChronoReadouts, OrnamentLabel, StarDivider } from './running/ChronoParts';
import { CycleBubbles } from './running/CycleBubbles';
import { ConfirmSessionMenu, PauseMenu } from './running/PauseMenu';
import { sessionMusicOn, setFocusPauseDim, setSessionMusicOn, subscribeSessionMusic } from './sessionChrome';

const KEEP_AWAKE_TAG = 'tatakae-focus-session';
const MS_PER_SEC = 1000;
const DIAL_MAX = 440;
interface Props {
  state: ActiveSessionState;
  /** True when the screen was opened for another quest while this session is running. */
  showAlreadyRunning: boolean;
}

export function RunningView({ state, showAlreadyRunning }: Props) {
  const db = useDb();
  const { colors: theme, palette } = useTheme();
  const { session, pauses } = state;
  // One render per displayed second, right after the digits change.
  const now = useNow(MS_PER_SEC, true, secondsAnchor(session, pauses));
  const [busy, run] = useSingleFlight();
  const [discardOpen, setDiscardOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(session.status === 'paused');
  const musicOn = useSyncExternalStore(subscribeSessionMusic, sessionMusicOn, sessionMusicOn);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  const questFetcher = useCallback(
    (conn: SqlDb) =>
      loadQuestTarget(conn, { taskId: session.taskId, habitOccurrenceId: session.habitOccurrenceId }),
    [session.taskId, session.habitOccurrenceId],
  );
  const quest = useQuery(['quests'], questFetcher).data ?? null;
  const cycle = useQuery(['sessions'], getPomodoroCycle).data ?? null;
  const inCycle = cycle !== null && cycle.currentSessionId === session.id;
  const keepScreenOn = useQuery(['settings'], getTimerSettings).data?.keepScreenOn ?? false;
  // Derived from the native state only: "active" is never shown without the system's confirmation.
  const blockingLabel = focusBlockingLabel(useBlockerOverview().data, session.id);

  const paused = session.status === 'paused';
  const view = timerView(session, pauses, now);
  const isCountdown = session.mode === 'countdown' && session.plannedSec !== null;
  const shown = isCountdown ? (view.remainingSec ?? 0) : view.focusedSec;
  const tooShort = canDiscard(view.focusedSec);
  const title = quest ? quest.title : en.focus.freeSession;
  const timeLabel = formatClock(shown);
  const caption = isCountdown ? en.focus.running.timeRemaining : en.focus.running.elapsed;
  const modeLabel = isCountdown
    ? en.focus.running.countdownLabel(Math.round((session.plannedSec ?? 0) / 60))
    : en.focus.running.stopwatchLabel;
  const line = chronoLine(palette);
  const dialSize = Math.min(DIAL_MAX, stage.width, stage.height);
  const readouts = isCountdown
    ? [
        { label: en.focus.running.focused, value: formatClock(view.focusedSec) },
        { label: en.focus.running.progress, value: `${Math.floor((view.progress ?? 0) * 100)}%` },
        { label: en.focus.running.endsAt, value: formatTimeOfDay(now + (view.remainingSec ?? 0) * MS_PER_SEC) },
      ]
    : [
        { label: en.focus.running.started, value: formatTimeOfDay(session.startedAt) },
        { label: en.focus.running.pauses, value: String(pauses.length) },
      ];

  useEffect(() => {
    if (!keepScreenOn) return undefined;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, [keepScreenOn]);

  useEffect(() => {
    setFocusPauseDim(paused);
    return () => setFocusPauseDim(false);
  }, [paused]);

  const abandonSession = () =>
    run(async () => {
      // Under 1 min: nothing is counted (auto-discarded). At 1 min+: stop early and save focus.
      await finishSession(
        db,
        systemClock,
        newId,
        session.id,
        tooShort ? { discard: true } : { reason: 'interrupted' },
      );
      setDiscardOpen(false);
      setMenuOpen(false);
    });

  /** The menu is the pause: opening it stops the clock, leaving it (any way but Abandon) restarts it. */
  const openMenu = () => {
    if (paused) {
      playUiEffect('popup');
      setMenuOpen(true);
      return;
    }
    playUiEffect('pomodoroPause');
    // Open at once; the DB write and the notification / blocker sync finish behind the menu.
    setMenuOpen(true);
    void run(() => pauseSession(db, systemClock, newId, session.id));
  };

  const resume = () => {
    setMenuOpen(false);
    setDiscardOpen(false);
    // Idempotent: a session that is already running stays as it is.
    void run(() => resumeSession(db, systemClock, session.id));
  };

  const toggleMusic = () => {
    const next = !musicOn;
    setSessionMusicOn(next);
    if (next) void touchAmbientPlayback();
  };

  return (
    <View style={styles.root}>
      {showAlreadyRunning ? <Text style={[styles.notice, { color: theme.warning }]}>{en.focus.prepare.alreadyActive}</Text> : null}

      <View style={styles.header}>
        <View style={styles.tool}>
          <RoundIconButton
            tone="glass"
            icon={musicOn ? 'music-note' : 'music-off'}
            label={musicOn ? en.focus.running.musicOn : en.focus.running.musicOff}
            onPress={toggleMusic}
          />
        </View>
        <View style={styles.headerCopy}>
          <OrnamentLabel label={inCycle ? en.focus.running.cycleHeading : en.focus.running.heading} />
          <Text style={[styles.quest, { color: theme.text }]} numberOfLines={2} accessibilityRole="header">
            {title}
          </Text>
        </View>
        <View style={styles.tool}>
          <RoundIconButton
            tone="glass"
            icon="pause"
            label={en.focus.running.menu}
            onPress={openMenu}
            effect={null}
            disabled={busy}
          />
        </View>
      </View>

      <View
        style={styles.stage}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setStage({ width, height });
        }}
      >
        {dialSize > 0 ? (
          <ChronoDial size={dialSize} progress={view.progress} focusedSec={view.focusedSec} paused={paused}>
            <Text style={[styles.caption, { color: paused ? line : theme.textMuted }]} numberOfLines={1}>
              {paused ? en.focus.running.paused : caption}
            </Text>
            <ChronoDigits
              value={timeLabel}
              fontSize={dialSize * 0.19}
              maxWidth={dialSize * 0.58}
              dim={paused}
              accessibilityLabel={en.focus.running.timerA11y(timeLabel)}
            />
            <StarDivider width={dialSize * 0.42} />
            <Text style={[styles.mode, { color: theme.textMuted }]} numberOfLines={1}>
              {modeLabel}
            </Text>
          </ChronoDial>
        ) : null}
      </View>

      <View style={styles.bottom}>
        {inCycle ? (
          <View style={styles.cycle}>
            <CycleBubbles
              rounds={cycle.plan.rounds}
              done={cycle.done}
              current={view.progress}
              label={en.focus.cycle.round(cycle.done + 1, cycle.plan.rounds)}
            />
          </View>
        ) : null}
        <ChronoReadouts items={readouts} />

        {blockingLabel ? <Text style={[styles.blocking, { color: theme.textFaint }]}>{blockingLabel}</Text> : null}
      </View>

      <PauseMenu
        visible={menuOpen}
        timeLabel={timeLabel}
        caption={caption}
        tooShort={tooShort}
        busy={busy}
        onResume={resume}
        onAbandon={() => {
          setMenuOpen(false);
          setDiscardOpen(true);
        }}
        onClose={resume}
      />

      <ConfirmSessionMenu
        visible={discardOpen}
        tooShort={tooShort}
        busy={busy}
        onConfirm={() => void abandonSession()}
        onCancel={resume}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.lg },
  notice: { ...type.label, marginBottom: space.sm, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  headerCopy: { flex: 1, alignItems: 'center', gap: 6 },
  quest: {
    fontSize: 26,
    lineHeight: 31,
    fontFamily: rpgFont.display,
    textAlign: 'center',
  },
  // Bleeds into the side padding so the clock can use the full screen width.
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 240, marginHorizontal: -space.md + 4 },
  caption: {
    fontFamily: rpgFont.display,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: 0.5,
  },
  mode: { ...type.caption, fontFamily: rpgFont.hud, marginTop: 4 },
  bottom: { gap: space.md },
  cycle: { marginBottom: space.xs },
  tool: { alignItems: 'center', gap: 4, width: 52, paddingTop: 2 },
  blocking: { ...type.caption, textAlign: 'center' },
});
