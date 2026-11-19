import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Animated, Easing, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { questCard, questCardGlowTone, type ThemeColors } from '../theme/tokens';
import type { IconName } from './Button';
import { FrostBlur, frostTint } from './Frost';
import { useBreath, useLap } from './glowMotion';

type GlowStop = { offset: number; color: string; opacity: number };

/**
 * `orbit` — breathing corner light plus a beam sweeping round the border.
 * `travel` — a steady light travelling along the border, lighting it where it passes.
 * `twin` — two such lights running opposite ways, crossing on the long edges.
 * `twin2` — the twin lights, bigger, brighter and faster.
 * `pulsar` — the same light held still on the top-left corner, pulsing in place of moving.
 * `pulsar2` — the pulsar, with the colored border lighting and dimming on the same beat.
 * `pulsar3` — a slow pulsar on the colored left border (as on the skill cards), the border
 *   lighting and dimming with it.
 * `beat` — the corner glow stays still while the whole border pulses at the pulsar's beat.
 * `scan` — a band of light sweeps left to right, lighting the top and bottom edges together.
 * `flicker` — the corner glow wavers like a flame.
 * `ignite` — still until the quest is checked; then a light runs once round the border
 *   from the corner and the finished border lights up behind it.
 * `off` — still glow.
 */
export type QuestGlowEffect =
  | 'orbit'
  | 'travel'
  | 'twin'
  | 'twin2'
  | 'pulsar'
  | 'pulsar2'
  | 'pulsar3'
  | 'beat'
  | 'scan'
  | 'flicker'
  | 'ignite'
  | 'off';

/** Every glow effect, in the order the Quests sparkle button cycles them. */
export const QUEST_GLOW_EFFECTS: readonly QuestGlowEffect[] = [
  'orbit',
  'travel',
  'twin',
  'twin2',
  'pulsar',
  'pulsar2',
  'pulsar3',
  'beat',
  'scan',
  'flicker',
  'ignite',
  'off',
];

/** One icon per glow effect, for pickers and the Quests sparkle button. */
export const QUEST_GLOW_EFFECT_ICONS: Record<QuestGlowEffect, IconName> = {
  orbit: 'creation',
  travel: 'motion-play-outline',
  twin: 'swap-horizontal',
  twin2: 'swap-horizontal-bold',
  pulsar: 'star-four-points',
  pulsar2: 'star-four-points-outline',
  pulsar3: 'star-circle-outline',
  beat: 'pulse',
  scan: 'scan-helper',
  flicker: 'fire',
  ignite: 'flash',
  off: 'creation-outline',
};

const shared = questCard.shared;

type Animatable = Animated.WithAnimatedValue<number>;

/** A light on the border line, with its glow inside the card. */
type BorderSpot = { key: string; x: Animatable; y: Animatable; opacity: Animatable; inner: Animatable; scale: Animatable };

/** A 0 → 1 value as an interpolation, so it can share paths with derived progressions. */
const asProgress = (value: Animated.Value) => value.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

/** Flame steps for `flicker`: target opacity and how long it takes to get there. */
const FLICKER_STEPS: readonly (readonly [number, number])[] = [
  [0.62, 140],
  [1, 90],
  [0.78, 180],
  [0.95, 120],
  [0.55, 220],
  [0.9, 100],
  [0.7, 160],
  [1, 80],
  [0.82, 200],
  [0.6, 130],
];

/** Soft round light: a radial gradient fading to nothing at its edge. */
function LightSpot({ radius, stops }: { radius: number; stops: readonly GlowStop[] }) {
  const id = `questGlow${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={radius * 2} height={radius * 2}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          {stops.map((stop) => (
            <Stop key={stop.offset} offset={stop.offset} stopColor={stop.color} stopOpacity={stop.opacity} />
          ))}
        </RadialGradient>
      </Defs>
      <Circle cx={radius} cy={radius} r={radius} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Irregular opacity for the corner glow, like a flame. Stays at 1 when off. */
function useFlicker(on: boolean) {
  const [value] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!on) {
      value.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence(
        FLICKER_STEPS.map(([toValue, duration]) =>
          Animated.timing(value, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [on, value]);
  return value;
}

/** 0 → 1 once each time the quest becomes done while `on`; rests at 1 (finished). */
function useIgnite(on: boolean, done: boolean) {
  const [value] = useState(() => new Animated.Value(1));
  const wasDone = useRef(done);
  useEffect(() => {
    const justDone = done && !wasDone.current;
    wasDone.current = done;
    if (!on || !justDone) return;
    value.setValue(0);
    const run = Animated.timing(value, {
      toValue: 1,
      duration: shared.igniteMs,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [on, done, value]);
  return value;
}

/**
 * Clockwise along the border line at constant speed: top, right, bottom, left.
 * Null until the card has been measured.
 */
function pulsarPath(progress: Animated.AnimatedInterpolation<number>, width: number, height: number, start = 0) {
  const inset = shared.pulsarInset;
  const w = width - inset * 2;
  const h = height - inset * 2;
  if (w <= 0 || h <= 0) return null;
  const lap = 2 * (w + h);
  const left = inset;
  const right = width - inset;
  const top = inset;
  const bottom = height - inset;
  const corners = [0, w / lap, (w + h) / lap, (2 * w + h) / lap, 1];
  /** Point on the border line at `p` (0 → 1 round from the top-left corner). */
  const at = (p: number): [number, number] => {
    const d = (p % 1) * lap;
    if (d <= w) return [left + d, top];
    if (d <= w + h) return [right, top + d - w];
    if (d <= 2 * w + h) return [right - (d - w - h), bottom];
    return [left, bottom - (d - 2 * w - h)];
  };
  // Starting `start` of a lap in, the path bends where the shifted corners fall.
  const inputRange = [0, 1, ...corners.flatMap((c) => [c - start, c - start + 1])]
    .filter((p) => p >= 0 && p <= 1)
    .sort((a, b) => a - b)
    .filter((p, index, all) => index === 0 || p - (all[index - 1] ?? 0) > 1e-6);
  const points = inputRange.map((p) => at(p + start));
  return {
    x: progress.interpolate({ inputRange, outputRange: points.map(([x]) => x) }),
    y: progress.interpolate({ inputRange, outputRange: points.map(([, y]) => y) }),
  };
}

/**
 * Glow frame. Open quest: a corner light on the top-left; finished: the light grows, the border
 * lights all round, and the halo pulses. `effect` picks the motion (see `QuestGlowEffect`);
 * the card surface and its color wash never move. Reduced motion freezes everything.
 */
export function QuestCardGlow({
  color,
  paint,
  done,
  effect = 'orbit',
  tinted = false,
  edge = 'corner',
  strength = 1,
  pulseHalo = false,
  spotScale = 1,
  borderWidth = shared.borderWidth,
  fill = false,
  minHeight,
  innerBoost = 1,
  frost = false,
  children,
}: {
  color: string;
  paint: ThemeColors;
  done: boolean;
  effect?: QuestGlowEffect;
  /** More of the quest color in the card background. */
  tinted?: boolean;
  /** Where an open card's border is lit: the top-left corner, or a short stretch of the left side. */
  edge?: 'corner' | 'left';
  /** Scales the border, halo and corner light (1 = quest card). Lower for text plates. */
  strength?: number;
  /** Pulsar effects: the halo around the card fades out and back in with the pulsar's beat. */
  pulseHalo?: boolean;
  /** Size of the travel and twin lights (1 = quest card). */
  spotScale?: number;
  /** Thickness of the lit border, in px (quest card default). */
  borderWidth?: number;
  /** Stretch to the parent's height instead of sizing to the content. */
  fill?: boolean;
  /** Overrides the quest card's minimum height (compact cards). */
  minHeight?: number;
  /** Multiplies the light cast inside the card by the border lights (1 = quest card). */
  innerBoost?: number;
  /**
   * Frosted glass: the surface keeps its colours at partial opacity over a blur of what sits
   * behind, and the lit border is drawn as a ring so it no longer fills the card from below.
   */
  frost?: boolean;
  children: ReactNode;
}) {
  const tone = questCardGlowTone(color, paint, tinted);
  const reduced = useReducedMotion();
  const still = reduced || effect === 'off';
  const orbitOn = !reduced && effect === 'orbit';
  const travelOn = !reduced && effect === 'travel';
  const twin2On = !reduced && effect === 'twin2';
  const twinOn = !reduced && (effect === 'twin' || twin2On);
  const pulsarOn = !reduced && (effect === 'pulsar' || effect === 'pulsar2' || effect === 'pulsar3');
  // Travel, twin and pulsar light the border with their own lights, in place of the corner light.
  const spotOn = travelOn || twinOn || pulsarOn;
  // Pulsar 2 keeps the colored border of the still glow; the others plain it and dim it once done.
  const plainBorder = spotOn && effect !== 'pulsar2' && effect !== 'pulsar3';
  const pulsar3 = effect === 'pulsar3';
  const pulsar2On = !reduced && (effect === 'pulsar2' || pulsar3);
  // Pulsar 3 always lights the left side, whatever the card asks for.
  const side = pulsar3 ? 'left' : edge;
  const beatOn = !reduced && effect === 'beat';
  const scanOn = !reduced && effect === 'scan';
  const flickerOn = !reduced && effect === 'flicker';
  const igniteOn = !reduced && effect === 'ignite';
  // Only the orbit effect moves the corner light; the others keep it still.
  const breath = useBreath(shared.breathMs, !orbitOn);
  const drift = useBreath(shared.driftMs, !orbitOn);
  // Where on the border the travel and twin lights begin, so side-by-side cards are out of step.
  const [startAt] = useState(() => Math.random());
  const [lit] = useState(() => new Animated.Value(done ? 1 : 0));
  useEffect(() => {
    Animated.timing(lit, {
      toValue: done ? 1 : 0,
      duration: still ? 0 : shared.glowMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [done, lit, still]);

  const pulse = breath.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const flareScale = Animated.multiply(
    breath.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1.18] }),
    lit.interpolate({ inputRange: [0, 1], outputRange: [1, shared.flareDoneScale] }),
  );
  const driftX = drift.interpolate({ inputRange: [0, 1], outputRange: [0, shared.driftX] });
  const driftY = drift.interpolate({ inputRange: [0, 1], outputRange: [0, shared.driftY] });
  const halo = Animated.multiply(lit, breath.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }));
  // With the border light a finished card keeps a dim border, so the light stands out.
  const ignite = useIgnite(igniteOn, done);
  // Ignite: the finished border fills in as the light runs round.
  const doneBorderBase = plainBorder
    ? lit.interpolate({ inputRange: [0, 1], outputRange: [0, shared.pulsarDoneBorder] })
    : igniteOn
      ? Animated.multiply(lit, ignite)
      : lit;
  const haloBase = plainBorder ? Animated.multiply(halo, shared.pulsarDoneBorder) : halo;
  const orbit = useLap(orbitOn, shared.orbitMs);
  const travel = useLap(travelOn || twinOn, twin2On ? shared.twin2Ms : shared.pulsarMs);
  const scan = useLap(scanOn, shared.scanMs);
  const flicker = useFlicker(flickerOn);
  const beat = useBreath(pulsar3 ? shared.pulsar3BeatMs : pulsarOn ? shared.pulsarStillBeatMs : shared.pulsarBeatMs, !pulsarOn && !beatOn);
  const borderPulse = beat.interpolate({ inputRange: [0, 1], outputRange: shared.pulsar2BorderOpacity });
  const doneBorder = pulsar2On ? Animated.multiply(doneBorderBase, borderPulse) : doneBorderBase;
  // Pulsing halo: dark when the pulsar is out, full when it peaks.
  const haloOpacity =
    pulseHalo && pulsarOn
      ? Animated.multiply(haloBase, beat.interpolate({ inputRange: [0, 1], outputRange: shared.pulsarHaloOpacity }))
      : haloBase;
  const spin = orbit.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onFrameLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
  };
  // A square as wide as the card's diagonal, spinning on the card's center: its beam sweeps every edge.
  const ring = { width: size.width, height: size.height, stroke: borderWidth };
  const reach = Math.ceil(Math.hypot(size.width, size.height));
  const inset = shared.pulsarInset;
  const borderBeat = beat.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.6] });
  const cornerOpacity = spotOn ? 0 : flickerOn ? flicker : pulse;
  const scanX = scan.interpolate({ inputRange: [0, 1], outputRange: [-shared.scanWidth, size.width] });
  const spots = borderSpots();

  /** The lights on the border line for the current effect. */
  function borderSpots(): BorderSpot[] {
    const steady = twin2On
      ? { opacity: 1, inner: shared.twin2Inner, scale: spotScale * shared.twin2Scale }
      : { opacity: 0.9, inner: 0.32, scale: spotScale };
    if (travelOn || twinOn) {
      const ahead = pulsarPath(asProgress(travel), size.width, size.height, startAt);
      if (!ahead) return [];
      const lights: BorderSpot[] = [{ key: 'ahead', ...ahead, ...steady }];
      if (twinOn) {
        // Starts opposite the first light and runs the other way round.
        const back = travel.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0.5, 0, 1, 0.5] });
        const behind = pulsarPath(back, size.width, size.height, startAt);
        if (behind) lights.push({ key: 'behind', ...behind, ...steady });
      }
      return lights;
    }
    if (pulsarOn) {
      return [
        {
          key: 'pulsar',
          x: inset,
          y: pulsar3 ? size.height / 2 : inset,
          opacity: beat.interpolate({ inputRange: [0, 1], outputRange: shared.pulsarStillOpacity }),
          inner: beat.interpolate({ inputRange: [0, 1], outputRange: shared.pulsarStillInner }),
          scale: beat.interpolate({ inputRange: [0, 1], outputRange: shared.pulsarStillScale }),
        },
      ];
    }
    if (igniteOn) {
      const run = pulsarPath(asProgress(ignite), size.width, size.height);
      if (!run) return [];
      // Visible only while running: fades in off the corner, out as it comes home.
      const shown = ignite.interpolate({ inputRange: [0, 0.04, 0.88, 1], outputRange: [0, 1, 1, 0] });
      return [{ key: 'ignite', ...run, opacity: shown, inner: Animated.multiply(shown, 0.4), scale: 1 }];
    }
    return [];
  }

  return (
    <View style={[styles.frame, fill && styles.fill, minHeight !== undefined && { minHeight }]} onLayout={onFrameLayout}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: strength }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.layer,
          { backgroundColor: frost ? 'transparent' : paint.night, boxShadow: tone.done.halo, opacity: haloOpacity },
        ]}
      />
      {/* With the border light the border stays plain: only that light lights it. */}
      {/* Pulsar 2: the colored border dims and lights on the pulsar's beat. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.layer, styles.clip, { opacity: pulsar2On ? borderPulse : 1 }]}
      >
        <BorderFill
          ring={frost ? ring : null}
          colors={plainBorder ? [paint.border, paint.border] : side === 'left' ? tone.idle.leftBorder : tone.idle.border}
          locations={plainBorder ? undefined : side === 'left' ? tone.idle.leftBorderLocations : tone.idle.borderLocations}
          start={side === 'left' ? shared.horizontalStart : shared.diagonalStart}
          end={side === 'left' ? shared.horizontalEnd : shared.diagonalEnd}
        />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.layer, styles.clip, { opacity: doneBorder }]}>
        <BorderFill
          ring={frost ? ring : null}
          colors={tone.done.border}
          locations={tone.done.borderLocations}
          start={shared.diagonalStart}
          end={shared.diagonalEnd}
        />
      </Animated.View>
      {beatOn ? (
        <Animated.View pointerEvents="none" style={[styles.layer, styles.clip, { opacity: borderBeat }]}>
          <BorderFill
            ring={frost ? ring : null}
            colors={tone.beatBorder}
            start={shared.diagonalStart}
            end={shared.diagonalEnd}
          />
        </Animated.View>
      ) : null}
      <View pointerEvents="none" style={[styles.layer, styles.clip]}>
        <Animated.View
          style={[
            styles.flare,
            { opacity: cornerOpacity, transform: [{ translateX: driftX }, { translateY: driftY }, { scale: flareScale }] },
          ]}
        >
          <LightSpot radius={shared.flareRadius} stops={tone.flare} />
        </Animated.View>
        {spots.map((spot) => (
          <Animated.View
            key={spot.key}
            style={[
              styles.pulsar,
              {
                opacity: spot.opacity,
                transform: [{ translateX: spot.x }, { translateY: spot.y }, { scale: spot.scale }],
              },
            ]}
          >
            <LightSpot radius={shared.pulsarRadius} stops={tone.pulsar} />
          </Animated.View>
        ))}
        {scanOn && size.width > 0 ? (
          <Animated.View style={[styles.scan, { transform: [{ translateX: scanX }] }]}>
            <LinearGradient
              colors={tone.scan}
              start={shared.horizontalStart}
              end={shared.horizontalEnd}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        ) : null}
        {orbitOn && reach > 0 ? (
          <Animated.View
            style={{
              position: 'absolute',
              width: reach,
              height: reach,
              left: (size.width - reach) / 2,
              top: (size.height - reach) / 2,
              transform: [{ rotate: spin }],
            }}
          >
            <LinearGradient
              colors={tone.orbit}
              locations={tone.orbitLocations}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={[styles.beam, { left: reach / 2, top: reach / 2 - shared.orbitBeam, width: reach / 2 }]}
            />
          </Animated.View>
        ) : null}
      </View>
      </View>
      <View
        style={[
          styles.surface,
          borderWidth !== shared.borderWidth && { margin: borderWidth, borderRadius: shared.radius - borderWidth },
        ]}
      >
        {frost ? <FrostBlur /> : null}
        <LinearGradient
          pointerEvents="none"
          colors={frost ? frostColors(tone.surface) : tone.surface}
          start={shared.horizontalStart}
          end={shared.horizontalEnd}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: lit }]}>
          <LinearGradient
            colors={frost ? frostColors(tone.done.surface) : tone.done.surface}
            start={shared.horizontalStart}
            end={shared.horizontalEnd}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={tone.done.wash}
            locations={tone.done.washLocations}
            start={shared.diagonalStart}
            end={shared.diagonalEnd}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        {children}
        {/* Over the content so the corner light also catches the icon tile, as in the reference. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.inner,
            {
              opacity: Animated.multiply(cornerOpacity, strength),
              transform: [{ translateX: driftX }, { scale: flareScale }],
            },
          ]}
        >
          <LightSpot radius={shared.innerRadius} stops={tone.inner} />
        </Animated.View>
        {spots.map((spot) => (
          <Animated.View
            key={spot.key}
            pointerEvents="none"
            style={[
              styles.pulsarInner,
              borderWidth !== shared.borderWidth && {
                top: -shared.pulsarInnerRadius - borderWidth,
                left: -shared.pulsarInnerRadius - borderWidth,
              },
              {
                opacity: innerBoost === 1 ? spot.inner : Animated.multiply(spot.inner, innerBoost),
                transform: [{ translateX: spot.x }, { translateY: spot.y }, { scale: spot.scale }],
              },
            ]}
          >
            <LightSpot radius={shared.pulsarInnerRadius} stops={tone.pulsarInner} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

type Point = { x: number; y: number };

function frostColors(colors: readonly string[]): [string, string, ...string[]] {
  return colors.map((color) => frostTint(color)) as [string, string, ...string[]];
}

/**
 * The lit border. Opaque cards fill the whole frame with it and the surface covers the middle;
 * a frosted card is see-through, so there it is stroked as a ring instead.
 */
function BorderFill({
  ring,
  colors,
  locations,
  start,
  end,
}: {
  ring: { width: number; height: number; stroke: number } | null;
  colors: readonly string[];
  locations?: readonly number[];
  start: Point;
  end: Point;
}) {
  const id = `ring${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (!ring) {
    return (
      <LinearGradient
        colors={colors as [string, string, ...string[]]}
        locations={locations as [number, number, ...number[]] | undefined}
        start={start}
        end={end}
        style={StyleSheet.absoluteFill}
      />
    );
  }
  if (ring.width === 0) return null;
  const half = ring.stroke / 2;
  return (
    <Svg width={ring.width} height={ring.height} style={StyleSheet.absoluteFill}>
      <Defs>
        <SvgLinearGradient id={id} x1={start.x} y1={start.y} x2={end.x} y2={end.y}>
          {colors.map((color, index) => (
            <Stop
              key={index}
              offset={locations?.[index] ?? index / Math.max(1, colors.length - 1)}
              stopColor={color}
            />
          ))}
        </SvgLinearGradient>
      </Defs>
      <Rect
        x={half}
        y={half}
        width={ring.width - ring.stroke}
        height={ring.height - ring.stroke}
        rx={shared.radius - half}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth={ring.stroke}
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  frame: {
    minHeight: shared.minHeight,
    borderRadius: shared.radius,
  },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: shared.radius,
  },
  clip: { overflow: 'hidden' },
  fill: { flex: 1 },
  /** Clipped to the card: the light shows on the border only, never outside the corner. */
  flare: {
    position: 'absolute',
    top: 3 - shared.flareRadius,
    left: 3 - shared.flareRadius,
  },
  inner: {
    position: 'absolute',
    top: 3 - shared.innerRadius,
    left: 3 - shared.innerRadius,
  },
  /** Centered on (0, 0); translated onto the corner, or along the border by `pulsarPath`. */
  pulsar: {
    position: 'absolute',
    top: -shared.pulsarRadius,
    left: -shared.pulsarRadius,
  },
  /** Full-height band; behind the surface it only shows on the border. */
  scan: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: shared.scanWidth,
  },
  /** Same light inside the surface, which starts one border width in. */
  pulsarInner: {
    position: 'absolute',
    top: -shared.pulsarInnerRadius - shared.borderWidth,
    left: -shared.pulsarInnerRadius - shared.borderWidth,
  },
  /** Points right from the spin center; its lower edge leads the clockwise turn. */
  beam: {
    position: 'absolute',
    height: shared.orbitBeam,
  },
  surface: {
    flex: 1,
    margin: shared.borderWidth,
    borderRadius: shared.radius - shared.borderWidth,
    overflow: 'hidden',
  },
});
