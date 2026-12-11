import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en } from '../../i18n/en';
import { playCheckHaptic, playSealHaptic } from '../../services/feedback';
import { playOnboardingSound, stopOnboardingSound } from '../audio/playOnboardingSound';
import { FeatureBackdrop } from '../onboarding/features/FeatureLayout';
import { EMBLEM_SIZE, SystemEmblem } from '../onboarding/v7/SystemEmblem';
import { withAlpha } from '../theme/color';
import { glowRoom, rpgFont } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { registerSystemBoot } from './systemBoot';

const NATIVE = Platform.OS !== 'web';
const t = en.onboarding.systemBoot;

/** Same pace as the onboarding's speech bubble: one character per tick, a breath on punctuation. */
const CHAR_MS = 26;
const PUNCT_MS = 140;
const LINE_HOLD_MS = 1100;
const COUNT_FROM = 3;
const TICK_MS = 1000;
/** Time given to Home to mount under the black screen before it switches back on. */
const DARK_HOLD_MS = 600;
const PULSE_RINGS = 3;
/** Where the end sound hits (after its rise), lined up with the screen switching off. */
const END_HIT_MS = 1300;
/** The end sound is mastered much louder than the run's other clips. */
const END_GAIN = 0.55;
/** The pulse rings start at the logo's glow, inside the emblem's HUD ring. */
const RING = EMBLEM_SIZE * 0.62;

type Line = { lead: string; accent: string; tail: string };
type Phase = 'idle' | 'scene' | 'dark' | 'on';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const run = (anim: Animated.CompositeAnimation) => new Promise<void>((resolve) => anim.start(() => resolve()));
const timing = (value: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.cubic)) =>
  Animated.timing(value, { toValue, duration, easing, useNativeDriver: NATIVE });

/**
 * The end of the onboarding, in its own look: the System's emblem comes back in the middle and says
 * the run is finalised, then counts down. The picture then switches off like an old screen, Home is
 * opened in the dark (`onDark`), and the screen switches back on over it.
 */
export function SystemBootOverlay() {
  const { colors, palette } = useTheme();
  const reducedMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();

  const [phase, setPhase] = useState<Phase>('idle');
  const [line, setLine] = useState<Line | null>(null);
  const [typed, setTyped] = useState(0);
  const [count, setCount] = useState<number | null>(null);
  const [flareKey, setFlareKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const [sceneIn] = useState(() => new Animated.Value(0));
  const [lineIn] = useState(() => new Animated.Value(0));
  const [countPop] = useState(() => new Animated.Value(0));
  const [crtY] = useState(() => new Animated.Value(1));
  const [crtX] = useState(() => new Animated.Value(1));
  const [flash] = useState(() => new Animated.Value(0));
  const [shutter] = useState(() => new Animated.Value(0));
  const [waves] = useState(() => Array.from({ length: PULSE_RINGS }, () => new Animated.Value(0)));

  useEffect(() => {
    let live = true;

    const pulse = () => {
      waves.forEach((wave) => wave.setValue(0));
      Animated.stagger(
        160,
        waves.map((wave) => timing(wave, 1, 1100)),
      ).start();
    };

    /** Types one line in, the keys sounding while it types, then holds it. */
    const say = async (next: Line) => {
      const full = next.lead + next.accent + next.tail;
      setLine(next);
      setTyped(reducedMotion ? full.length : 0);
      setFlareKey((key) => key + 1);
      lineIn.setValue(reducedMotion ? 1 : 0);
      if (!reducedMotion) {
        timing(lineIn, 1, 380).start();
        playOnboardingSound('typing');
        for (let shown = 1; shown <= full.length && live; shown += 1) {
          setTyped(shown);
          await sleep(/[.,!?]/.test(full[shown - 1] ?? '') ? PUNCT_MS : CHAR_MS);
        }
        stopOnboardingSound('typing');
      }
      await sleep(LINE_HOLD_MS);
      if (!reducedMotion && live) await run(timing(lineIn, 0, 260, Easing.in(Easing.cubic)));
    };

    const play = async (onDark: () => void) => {
      sceneIn.setValue(0);
      crtX.setValue(1);
      crtY.setValue(1);
      flash.setValue(0);
      shutter.setValue(0);
      setCount(null);
      setLine(null);
      setBusy(false);
      setPhase('scene');
      playOnboardingSound('elegant');
      await run(timing(sceneIn, 1, reducedMotion ? 0 : 600));

      for (const next of t.lines) {
        if (!live) return;
        await say(next);
      }
      if (!live) return;

      // The countdown: the ring spins up, each number pops in under a wave of HUD rings.
      setBusy(true);
      setLine({ lead: t.countdown, accent: '', tail: '' });
      setTyped(t.countdown.length);
      lineIn.setValue(reducedMotion ? 1 : 0);
      if (!reducedMotion) timing(lineIn, 1, 380).start();
      // The end sound rises under the countdown and hits as the screen switches off.
      const endSound = setTimeout(() => {
        if (live) playOnboardingSound('endOnboard', END_GAIN);
      }, Math.max(0, COUNT_FROM * TICK_MS - END_HIT_MS));
      for (let n = COUNT_FROM; n >= 1 && live; n -= 1) {
        setCount(n);
        setFlareKey((key) => key + 1);
        playCheckHaptic();
        if (!reducedMotion) {
          countPop.setValue(0);
          Animated.spring(countPop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: NATIVE }).start();
          pulse();
        }
        await sleep(TICK_MS);
      }
      if (!live) {
        clearTimeout(endSound);
        return;
      }

      playSealHaptic();
      playOnboardingSound('tvOff');
      if (reducedMotion) {
        onDark();
        setPhase('idle');
        return;
      }

      // Power off: the picture folds to a thin line, darkening as it goes, then to a dot, then black.
      await run(
        Animated.parallel([
          timing(crtY, 0.006, 220, Easing.in(Easing.cubic)),
          timing(flash, 0.55, 220, Easing.in(Easing.quad)),
        ]),
      );
      await run(
        Animated.parallel([
          timing(crtX, 0.015, 200, Easing.in(Easing.cubic)),
          timing(flash, 1, 200, Easing.in(Easing.quad)),
        ]),
      );
      flash.setValue(0);
      setPhase('dark');
      onDark();
      await sleep(DARK_HOLD_MS);
      if (!live) return;

      // Power on over Home: a faint dot, a line across, then the picture opens up from the middle.
      crtY.setValue(0.004);
      crtX.setValue(0.015);
      setPhase('on');
      await run(timing(flash, 1, 100, Easing.linear));
      await run(timing(crtX, 1, 220));
      await run(
        Animated.parallel([
          timing(crtY, 1, 340),
          timing(shutter, 1, 340),
          timing(flash, 0, 160, Easing.out(Easing.quad)),
        ]),
      );
      if (live) setPhase('idle');
    };

    const unregister = registerSystemBoot((onDark) => void play(onDark));
    return () => {
      live = false;
      stopOnboardingSound('typing');
      unregister();
    };
  }, [reducedMotion, sceneIn, lineIn, countPop, crtX, crtY, flash, shutter, waves]);

  if (phase === 'idle') return null;

  const half = height / 2;
  const accent = palette.secondary;
  /** The tube's beam as it switches back on: a thin line in the realm's light, gone as the picture opens. */
  const beam = (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: withAlpha(accent, 0.7),
          boxShadow: `0 0 24px 6px ${withAlpha(accent, 0.5)}`,
          opacity: flash,
          transform: [{ scaleX: crtX }, { scaleY: crtY }],
        },
      ]}
    />
  );

  if (phase === 'on' || phase === 'dark') {
    return (
      <View style={styles.root} pointerEvents="auto">
        <Animated.View
          style={[
            styles.panel,
            {
              top: 0,
              height: half + 1,
              transform: [{ translateY: shutter.interpolate({ inputRange: [0, 1], outputRange: [0, -half - 2] }) }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.panel,
            {
              top: half - 1,
              height: half + 1,
              transform: [{ translateY: shutter.interpolate({ inputRange: [0, 1], outputRange: [0, half + 2] }) }],
            },
          ]}
        />
        {phase === 'on' ? beam : null}
      </View>
    );
  }

  const full = line ? line.lead + line.accent + line.tail : '';
  const shown = full.slice(0, typed);
  const lead = shown.slice(0, line?.lead.length ?? 0);
  const accentPart = shown.slice(lead.length, lead.length + (line?.accent.length ?? 0));
  const tail = shown.slice(lead.length + accentPart.length);
  const typing = typed < full.length;
  const emblemTop = height * 0.3 - EMBLEM_SIZE / 2;

  return (
    <View style={[styles.root, { backgroundColor: '#000' }]} pointerEvents="auto" accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: sceneIn, transform: [{ scaleX: crtX }, { scaleY: crtY }] }]}>
        <FeatureBackdrop reducedMotion={reducedMotion} />

        {waves.map((wave, index) => (
          <Animated.View
            key={index}
            pointerEvents="none"
            style={[
              styles.pulse,
              {
                top: emblemTop,
                left: (width - RING) / 2,
                borderColor: withAlpha(accent, 0.7),
                opacity: wave.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.8, 0] }),
                transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [0.7, 2.1] }) }],
              },
            ]}
          />
        ))}

        <Animated.View
          style={[
            styles.emblem,
            {
              top: emblemTop,
              left: (width - EMBLEM_SIZE) / 2,
              transform: [{ scale: sceneIn.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
            },
          ]}
        >
          <SystemEmblem flareKey={flareKey} busy={busy} reducedMotion={reducedMotion} />
        </Animated.View>

        <View style={[styles.words, { top: emblemTop + EMBLEM_SIZE + 24 }]}>
          {line ? (
            <Animated.View
              style={{
                opacity: lineIn,
                transform: [{ translateY: lineIn.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
              }}
            >
              <Text
                style={[styles.bigLine, { color: colors.text }, count !== null && styles.countdownLabel]}
                accessibilityRole="header"
                accessibilityLabel={full}
                accessibilityLiveRegion="polite"
              >
                {lead}
                {accentPart ? <Text style={{ color: accent }}>{accentPart}</Text> : null}
                {tail}
                {typing ? <Text style={{ color: accent }}>▍</Text> : null}
              </Text>
            </Animated.View>
          ) : null}
          {count !== null ? (
            <Animated.Text
              accessibilityLiveRegion="assertive"
              style={[
                styles.count,
                {
                  color: accent,
                  textShadowColor: withAlpha(accent, 0.8),
                  opacity: countPop,
                  transform: [{ scale: countPop.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] }) }],
                },
              ]}
            >
              {count}
            </Animated.Text>
          ) : null}
        </View>

        {/* The picture going dark as it folds away: it ends in black, never in white. */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: flash }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 1000, elevation: 1000 },
  emblem: { position: 'absolute', width: EMBLEM_SIZE, height: EMBLEM_SIZE },
  pulse: {
    position: 'absolute',
    width: RING,
    height: RING,
    marginTop: (EMBLEM_SIZE - RING) / 2,
    borderRadius: EMBLEM_SIZE,
    borderWidth: 1.5,
  },
  words: { position: 'absolute', left: 28, right: 28, alignItems: 'center' },
  bigLine: { fontFamily: rpgFont.display, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  countdownLabel: { fontSize: 24, lineHeight: 30 },
  count: {
    fontFamily: rpgFont.display,
    fontSize: 96,
    lineHeight: 108,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 22,
    ...glowRoom(22),
    marginTop: 8 + glowRoom(22).marginVertical,
  },
  panel: { position: 'absolute', left: 0, right: 0, backgroundColor: '#000' },
});
