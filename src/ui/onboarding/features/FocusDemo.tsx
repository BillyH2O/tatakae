import { useRef, useState } from 'react';
import { type HostInstance, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import { focusDemoAt } from '../../../domain/onboardingDemo';
import { xpForFocusedSec } from '../../../domain/xp';
import { en, formatClock } from '../../../i18n/en';
import { playUiEffect } from '../../audio/playUiEffect';
import { ChronoDial } from '../../focus/running/ChronoDial';
import { ChronoDigits, StarDivider } from '../../focus/running/ChronoParts';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space, type } from '../../theme/tokens';
import { DEMO_TICK_MS, useDemoClock } from './demoMotion';
import { LockedApps } from './LockedApps';

const t = en.onboarding.features.focus;

/** The whole session runs out in `RUN_MS` (calm enough to read the seconds), then holds on the won dial. */
const RUN_MS = 30000;
const HOLD_MS = 2600;
/** Leaves room under the dial for the locked apps. */
const DIAL_MAX = 320;

/** The dial's caption, digits, divider and mode line, as on the running Focus screen. */
export function DemoDialFace({
  size,
  secondsLeft,
  caption,
  mode,
  lit,
  dim = false,
}: {
  size: number;
  secondsLeft: number;
  caption: string;
  mode: string;
  /** Caption and mode in the accent (paused, won). */
  lit: boolean;
  dim?: boolean;
}) {
  const { colors, palette } = useTheme();
  const timeLabel = formatClock(secondsLeft);
  const tone = lit ? palette.secondary : colors.textMuted;
  return (
    <>
      <Text style={[styles.caption, { color: tone }]} numberOfLines={1}>
        {caption}
      </Text>
      <ChronoDigits
        value={timeLabel}
        fontSize={size * 0.19}
        maxWidth={size * 0.58}
        dim={dim}
        accessibilityLabel={en.focus.running.timerA11y(timeLabel)}
      />
      <StarDivider width={size * 0.42} />
      <Text style={[styles.mode, { color: tone }]} numberOfLines={1}>
        {mode}
      </Text>
    </>
  );
}

/**
 * The Focus clock face, a session played fast: the arc runs out, the session is won, it starts
 * again. The distracting apps under it stay locked the whole session and open once it is won.
 * Tapping the dial pauses or resumes it, as the pause button does in a real session.
 */
export function FocusDemo({
  reducedMotion,
  onDialCenter,
  dialMax = DIAL_MAX,
  realTime = false,
  showApps = false,
}: {
  reducedMotion: boolean;
  /** Largest dial size. */
  dialMax?: number;
  /** The clock runs at the real pace of a session (one second a second) instead of played fast. */
  realTime?: boolean;
  /** The locked apps even on a build that cannot lock. */
  showApps?: boolean;
  /** Window y of the dial's centre, so the backdrop's rings can sit around it. */
  onDialCenter?: (y: number) => void;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [paused, setPaused] = useState(false);
  const dialRef = useRef<HostInstance>(null);
  const sessionMin = PRODUCT.onboarding.defaultFocusSpanMin;
  const runMs = realTime ? sessionMin * 60_000 : RUN_MS;
  const elapsed = useDemoClock(runMs + HOLD_MS, { running: !paused, reducedMotion });
  const frame = focusDemoAt(reducedMotion ? runMs : elapsed, { sessionMin, runMs, holdMs: HOLD_MS });
  const size = Math.min(dialMax, width - space.lg * 2);
  const canPause = !reducedMotion && !frame.done;

  const togglePause = () => {
    playUiEffect(paused ? 'button' : 'pomodoroPause');
    setPaused((value) => !value);
  };

  return (
    <View style={styles.focus}>
      <Text style={[styles.quest, { color: colors.text }]} numberOfLines={1}>
        {t.quest}
      </Text>
      <View
        ref={dialRef}
        collapsable={false}
        onLayout={() => dialRef.current?.measureInWindow((_x, y, _w, height) => onDialCenter?.(y + height / 2))}
      >
        <Pressable
          onPress={togglePause}
          disabled={!canPause && !paused}
          accessibilityRole="button"
          accessibilityLabel={paused ? t.resumeA11y : t.pauseA11y}
        >
          <ChronoDial size={size} progress={frame.progress} paused={paused} glideMs={DEMO_TICK_MS}>
            <DemoDialFace
              size={size}
              secondsLeft={frame.secondsLeft}
              caption={paused ? en.focus.running.paused : frame.done ? t.won : en.focus.running.timeRemaining}
              mode={frame.done ? t.xp(xpForFocusedSec(sessionMin * 60)) : en.focus.running.countdownLabel(sessionMin)}
              lit={paused || frame.done}
              dim={paused}
            />
          </ChronoDial>
        </Pressable>
      </View>
      <LockedApps locked={!frame.done} reducedMotion={reducedMotion} always={showApps} />
    </View>
  );
}

const styles = StyleSheet.create({
  focus: { alignItems: 'center', gap: space.md },
  quest: { fontFamily: rpgFont.display, fontSize: 24, lineHeight: 29, textAlign: 'center' },
  caption: { fontFamily: rpgFont.display, fontSize: 19, lineHeight: 24, letterSpacing: 0.5 },
  mode: { ...type.caption, fontFamily: rpgFont.hud, marginTop: 4 },
});
