import { useEffect, useId, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { TrainingWorldState } from './useTrainingStatus';
import {
  WORLD_LIGHT,
  worldAmbientGlows,
  worldFireflies,
  worldLandmarks,
  type WorldGlow,
  type WorldLight,
} from './world';

const NATIVE_DRIVER = Platform.OS !== 'web';

/** A 0 → 1 → 0 wave on repeat. Reduced motion holds it at the middle. */
function useBreath(period: number, delay = 0, still = false) {
  const [value] = useState(() => new Animated.Value(still ? 0.5 : 0));
  useEffect(() => {
    if (still) {
      value.setValue(0.5);
      return undefined;
    }
    const half = period / 2;
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: half, easing: ease, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(value, { toValue: 0, duration: half, easing: ease, useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [value, period, delay, still]);
  return value;
}

/** [offset, white core, opacity] of a point of light, and of an even wash over a surface. */
const POINT_STOPS = [
  [0, true, 0.9],
  [0.18, false, 0.85],
  [0.5, false, 0.3],
  [1, false, 0],
] as const;
const WASH_STOPS = [
  [0, false, 0.6],
  [0.6, false, 0.4],
  [1, false, 0],
] as const;

/** Soft radial light, centered on a point of the art (an oval when it has a height). */
function Glow({ glow, artWidth, artHeight, still }: { glow: WorldGlow; artWidth: number; artHeight: number; still: boolean }) {
  const id = useId().replace(/:/g, '');
  const breath = useBreath(glow.period, glow.delay, still);
  const size = glow.size * artWidth;
  const tall = glow.height ? glow.height * artHeight : size;
  const color = WORLD_LIGHT[glow.light];
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.abs,
        {
          left: glow.x * artWidth - size / 2,
          top: glow.y * artHeight - tall / 2,
          width: size,
          height: tall,
          opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [glow.min, glow.max] }),
          transform: [
            { scale: breath.interpolate({ inputRange: [0, 1], outputRange: glow.wash ? [0.97, 1.03] : [0.9, 1.1] }) },
          ],
        },
      ]}
    >
      <Svg width={size} height={tall}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            {(glow.wash ? WASH_STOPS : POINT_STOPS).map(([offset, white, opacity]) => (
              <Stop key={offset} offset={offset} stopColor={white ? '#FFFFFF' : color} stopOpacity={opacity} />
            ))}
          </RadialGradient>
        </Defs>
        <Ellipse cx={size / 2} cy={tall / 2} rx={size / 2} ry={tall / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** Bubble around the robot while the App Blocker is on; a ripple runs out of it while apps are blocked. */
function Shield({ artWidth, artHeight, blocking, still }: { artWidth: number; artHeight: number; blocking: boolean; still: boolean }) {
  const id = useId().replace(/:/g, '');
  const breath = useBreath(blocking ? 1600 : 3200, 0, still);
  const ripple = useBreath(2400, 0, still || !blocking);
  const shape = worldLandmarks.robotShield;
  const width = shape.width * artWidth;
  const height = shape.height * artHeight;
  const color = WORLD_LIGHT.shield;
  const frame = {
    left: shape.x * artWidth - width / 2,
    top: shape.y * artHeight - height / 2,
    width,
    height,
  };
  const bubble = (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0.55" stopColor={color} stopOpacity={0.04} />
          <Stop offset="0.85" stopColor={color} stopOpacity={0.22} />
          <Stop offset="1" stopColor={color} stopOpacity={0.55} />
        </RadialGradient>
      </Defs>
      <Ellipse
        cx={width / 2}
        cy={height / 2}
        rx={width / 2 - 2}
        ry={height / 2 - 2}
        fill={`url(#${id})`}
        stroke={color}
        strokeOpacity={0.85}
        strokeWidth={1.5}
      />
    </Svg>
  );
  return (
    <>
      {blocking && !still ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.abs,
            frame,
            {
              opacity: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
              transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) }],
            },
          ]}
        >
          {bubble}
        </Animated.View>
      ) : null}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.abs,
          frame,
          {
            opacity: breath.interpolate({ inputRange: [0, 1], outputRange: blocking ? [0.75, 1] : [0.55, 0.85] }),
            transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1.03] }) }],
          },
        ]}
      >
        {bubble}
      </Animated.View>
    </>
  );
}

/** Spark rising from the grass, swaying, then fading out. */
function Firefly({
  x,
  y,
  period,
  delay,
  artWidth,
  artHeight,
}: {
  x: number;
  y: number;
  period: number;
  delay: number;
  artWidth: number;
  artHeight: number;
}) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: period, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }),
    );
    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [t, period, delay]);
  const rise = artHeight * 0.08;
  const sway = artWidth * 0.025;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.abs,
        styles.firefly,
        {
          left: x * artWidth,
          top: y * artHeight,
          backgroundColor: WORLD_LIGHT.gold,
          boxShadow: `0 0 6px 2px ${WORLD_LIGHT.gold}`,
          opacity: t.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 0.95, 0.7, 0] }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] }) },
            { translateX: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, sway, 0, -sway, 0] }) },
          ],
        },
      ]}
    />
  );
}

function glowAt(
  point: { x: number; y: number },
  light: WorldLight,
  size: number,
  lit: boolean,
  period: number,
  delay = 0,
): WorldGlow {
  return {
    ...point,
    light,
    size: lit ? size * 1.35 : size,
    min: lit ? 0.6 : 0.2,
    max: lit ? 1 : 0.6,
    period: lit ? period * 0.6 : period,
    delay,
  };
}

/**
 * Light and motion over the village art: breathing crystals, flickering lanterns, fireflies,
 * and landmarks that light up with what the user did today. Sized and placed like the art.
 */
export function TrainingWorldLife({
  art,
  state,
}: {
  art: { width: number; height: number; left: number; top: number };
  state: TrainingWorldState;
}) {
  const still = useReducedMotion();
  const { width, height } = art;
  const L = worldLandmarks;

  const landmarkGlows: WorldGlow[] = [
    glowAt(L.hourglass, 'crystal', 0.12, state.focusing, 2400),
    glowAt(L.door, 'crystal', 0.08, state.focusing, 2800, 600),
    glowAt(L.centralCrystal, 'crystal', 0.2, state.whyRead, 3600),
    glowAt(L.robotCore, 'crystal', 0.05, state.shield, 1800),
    glowAt(L.book, 'crystal', 0.11, state.journalDone, 3000),
    glowAt(L.bookGem, 'crystal', 0.07, state.journalDone, 2200, 500),
    ...L.boardLanterns.map((point, index) => glowAt(point, 'warm', 0.08, false, 1000, index * 300)),
  ];
  // Every quest done: a faint blue wash over the whole panel of quest sheets.
  if (state.questsDone) {
    const sheets = L.boardSheets;
    landmarkGlows.push({
      x: sheets.x,
      y: sheets.y,
      size: sheets.width,
      height: sheets.height,
      light: 'crystal',
      wash: true,
      min: 0.25,
      max: 0.5,
      period: 3600,
    });
  }
  return (
    <View pointerEvents="none" style={[styles.abs, { left: art.left, top: art.top, width, height }]}>
      {[...worldAmbientGlows, ...landmarkGlows].map((glow, index) => (
        <Glow key={`${glow.x}:${glow.y}:${index}`} glow={glow} artWidth={width} artHeight={height} still={still} />
      ))}
      {state.shield ? <Shield artWidth={width} artHeight={height} blocking={state.blocking} still={still} /> : null}
      {still
        ? null
        : worldFireflies.map((fly) => (
            <Firefly key={`${fly.x}:${fly.y}`} {...fly} artWidth={width} artHeight={height} />
          ))}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  firefly: { width: 4, height: 4, borderRadius: 2 },
});
