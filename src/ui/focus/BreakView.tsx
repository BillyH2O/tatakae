import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ActiveBreak } from '../../config/appStateKeys';
import { currentRound, setComplete } from '../../domain/timer/pomodoroCycle';
import { useDb } from '../../hooks/useDb';
import { useNow } from '../../hooks/useNow';
import { useQuery } from '../../hooks/useQuery';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en, formatClock, formatDuration } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { continueCycle, endCycle, getPomodoroCycle } from '../../services/pomodoroService';
import { endBreak } from '../../services/sessionService';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { RoundIconButton } from '../components/RoundIconButton';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';
import { ChronoDial } from './running/ChronoDial';
import { ChronoDigits, OrnamentLabel, StarDivider } from './running/ChronoParts';
import { CycleBubbles } from './running/CycleBubbles';
import { setFocusBreakTone } from './sessionChrome';

const MS_PER_SEC = 1000;
const DIAL_MAX = 340;

/**
 * Break countdown. Not focus, no session. Nothing starts automatically afterwards: in a pomodoro
 * cycle the next round is one tap away (or skips the break), outside a cycle it goes back to setup.
 */
export function BreakView({ breakState }: { breakState: ActiveBreak }) {
  const db = useDb();
  const { colors: theme } = useTheme();
  const endsAt = breakState.startedAt + breakState.durationSec * MS_PER_SEC;
  // One render per displayed second, right after the digits change.
  const now = useNow(MS_PER_SEC, true, endsAt);
  const [busy, run] = useSingleFlight();
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const cycleData = useQuery(['sessions'], getPomodoroCycle).data ?? null;
  const cycle = breakState.kind ? cycleData : null;

  useEffect(() => {
    setFocusBreakTone(true);
    return () => setFocusBreakTone(false);
  }, []);

  const remainingSec = Math.max(0, Math.ceil((endsAt - now) / MS_PER_SEC));
  const over = remainingSec === 0;
  const progress = Math.min(1, Math.max(0, (now - breakState.startedAt) / (breakState.durationSec * MS_PER_SEC)));
  const dialSize = Math.min(DIAL_MAX, stage.width, stage.height);
  const long = breakState.kind === 'long';
  const heading = over
    ? en.focus.break.over
    : breakState.kind === 'long'
      ? en.focus.break.long
      : breakState.kind === 'short'
        ? en.focus.break.short
        : en.focus.break.title;

  const primaryLabel = cycle
    ? over
      ? setComplete(cycle)
        ? en.focus.break.newCycle
        : en.focus.break.startRound(currentRound(cycle), cycle.plan.rounds)
      : en.focus.break.skip
    : over
      ? en.focus.break.startSession
      : en.focus.break.end;

  const primary = () =>
    void run(async () => {
      if (cycle) await continueCycle(db, systemClock, newId);
      else await endBreak(db, systemClock);
    });

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <OrnamentLabel label={heading} />
      </View>

      <View
        style={styles.stage}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setStage({ width, height });
        }}
      >
        {dialSize > 0 ? (
          <ChronoDial size={dialSize} progress={progress} tone="break">
            <ChronoDigits
              value={formatClock(remainingSec)}
              fontSize={dialSize * 0.19}
              maxWidth={dialSize * 0.58}
              tone="break"
              accessibilityLabel={en.focus.running.timerA11y(formatDuration(remainingSec))}
            />
            <StarDivider width={dialSize * 0.42} />
            <Text style={[styles.sub, { color: theme.textMuted }]}>{en.focus.break.subtitle}</Text>
          </ChronoDial>
        ) : null}
      </View>

      {cycle ? (
        <CycleBubbles
          rounds={cycle.plan.rounds}
          done={cycle.done}
          current={null}
          tone="break"
          label={long ? en.focus.summary.cycleDone(cycle.done, cycle.plan.rounds) : en.focus.cycle.round(currentRound(cycle), cycle.plan.rounds)}
        />
      ) : null}

      {over || long ? (
        <Text style={[styles.body, { color: theme.textMuted }]}>{long && !over ? en.focus.break.longBody : en.focus.break.overBody}</Text>
      ) : null}

      <HolographicGameButton
        fullWidth
        tone={over ? 'active' : 'background'}
        label={primaryLabel}
        showPlayIcon={over}
        loading={busy}
        disabled={busy}
        onPress={primary}
      />
      {cycle ? (
        <View style={styles.tools}>
          <RoundIconButton
            tone="glass"
            icon="stop"
            label={en.focus.break.endCycle}
            disabled={busy}
            onPress={() => void run(() => endCycle(db, systemClock))}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.md, gap: space.md },
  header: { alignItems: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 220 },
  sub: { ...type.caption, fontFamily: rpgFont.hud, marginTop: 4 },
  body: { ...type.body, textAlign: 'center' },
  tools: { flexDirection: 'row', justifyContent: 'center' },
});
