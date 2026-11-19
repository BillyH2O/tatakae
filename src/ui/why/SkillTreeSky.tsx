import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { mixHex, withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';

interface Star {
  x: number;
  y: number;
  r: number;
  glow: number;
}

function unit(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Stars of one screen-high band, in band fractions. Each band index gets its own stars. */
function starsFor(band: number): readonly Star[] {
  const o = band * 1000;
  return Array.from({ length: 56 }, (_, index) => ({
    x: unit(o + index + 3),
    y: unit(o + index + 41),
    r: 0.7 + unit(o + index + 80) * 1.7,
    glow: 0.28 + unit(o + index + 120) * 0.62,
  }));
}

function near(a: Star, b: Star): boolean {
  const dx = (a.x - b.x) * 1.4;
  const dy = a.y - b.y;
  const distance = Math.hypot(dx, dy);
  return distance > 0.08 && distance < 0.22;
}

/** Short chains rather than webs: a star joins at most two others. */
function linksFor(stars: readonly Star[]): [number, number][] {
  const links: [number, number][] = [];
  const degree = new Map<number, number>();
  const free = (index: number) => (degree.get(index) ?? 0) < 2;
  for (let left = 0; left < stars.length && links.length < 12; left += 1) {
    for (let right = left + 1; right < stars.length && links.length < 12; right += 1) {
      const a = stars[left];
      const b = stars[right];
      if (a && b && free(left) && free(right) && near(a, b)) {
        links.push([left, right]);
        degree.set(left, (degree.get(left) ?? 0) + 1);
        degree.set(right, (degree.get(right) ?? 0) + 1);
      }
    }
  }
  return links;
}

/** Roughly bell-shaped value in -1..1, so dust gathers in the middle of the milky way. */
function bell(seed: number): number {
  return ((unit(seed) + unit(seed + 0.37) + unit(seed + 0.71)) / 3) * 2 - 1;
}

/** Milky way center line in band fractions: corner to corner, flipping each band so the bands join. */
function milkyX(band: number, t: number): number {
  const along = band % 2 === 0 ? 0.08 + 0.84 * t : 0.92 - 0.84 * t;
  return along + 0.07 * Math.sin(t * Math.PI * 2);
}

interface Cloud {
  /** Position along the milky way (0..1) and offset across it, in band heights. */
  t: number;
  across: number;
  length: number;
  thickness: number;
}

interface Dust {
  t: number;
  across: number;
  /** Free dust ignores the milky way and uses `t` / `across` as plain x / y fractions. */
  free: boolean;
  r: number;
  glow: number;
}

function cloudsFor(band: number, count: number, spread: number, length: number, thickness: number, salt: number) {
  const o = band * 1000 + salt;
  return Array.from(
    { length: count },
    (_, index): Cloud => ({
      t: (index + 0.5) / count + (unit(o + index) - 0.5) * 0.06,
      across: bell(o + index + 50) * spread,
      length: length * (0.8 + unit(o + index + 90) * 0.4),
      thickness: thickness * (0.75 + unit(o + index + 130) * 0.5),
    }),
  );
}

function dustFor(band: number): readonly Dust[] {
  const o = band * 1000 + 500;
  return Array.from({ length: 280 }, (_, index) => ({
    t: unit(o + index),
    across: index % 4 === 0 ? unit(o + index + 300) : bell(o + index + 300) * 0.11,
    free: index % 4 === 0,
    r: 0.3 + unit(o + index + 600) * 0.7,
    glow: 0.22 + unit(o + index + 700) * 0.6,
  }));
}

function brightFor(band: number): readonly Star[] {
  const o = band * 1000 + 900;
  return Array.from({ length: 6 }, (_, index) => ({
    x: 0.06 + unit(o + index) * 0.88,
    y: 0.04 + unit(o + index + 20) * 0.92,
    r: 7 + unit(o + index + 40) * 7,
    glow: 0.65 + unit(o + index + 60) * 0.35,
  }));
}

const BANDS = new Map<
  number,
  {
    stars: readonly Star[];
    links: [number, number][];
    dust: readonly Dust[];
    bright: readonly Star[];
    body: readonly Cloud[];
    core: readonly Cloud[];
    lanes: readonly Cloud[];
    rose: readonly Cloud[];
  }
>();
function bandSky(band: number) {
  let sky = BANDS.get(band);
  if (!sky) {
    const stars = starsFor(band);
    sky = {
      stars,
      links: linksFor(stars),
      dust: dustFor(band),
      bright: brightFor(band),
      body: cloudsFor(band, 9, 0.05, 0.17, 0.1, 10),
      core: cloudsFor(band, 14, 0.02, 0.08, 0.03, 30),
      lanes: cloudsFor(band, 8, 0.025, 0.08, 0.011, 70),
      rose: cloudsFor(band, 5, 0.1, 0.11, 0.06, 110),
    };
    BANDS.set(band, sky);
  }
  return sky;
}

/** A point of the milky way in pixels, with the band's direction there (degrees) for rotated clouds. */
function milkyPoint(band: number, t: number, across: number, width: number, bandHeight: number) {
  const sign = band % 2 === 0 ? 1 : -1;
  const dx = width * (sign * 0.84 + 0.07 * Math.PI * 2 * Math.cos(t * Math.PI * 2));
  const dy = bandHeight;
  const length = Math.hypot(dx, dy);
  const offset = across * bandHeight;
  return {
    x: milkyX(band, t) * width - (dy / length) * offset,
    y: band * bandHeight + t * bandHeight + (dx / length) * offset,
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

/**
 * Deep-space sky behind the skill tree, as tall as the tree: a faint celestial dome over the first
 * screen, a milky way winding corner to corner with dust lanes, star dust, bright stars with
 * diffraction spikes, and constellations. Everything is laid out band by band (one band per screen
 * height) and the milky way flips direction each band, so the night has no seam while scrolling.
 * Colors come from the active palette.
 */
function SkillTreeSkyView({
  width,
  height,
  bandHeight,
  accent,
}: {
  width: number;
  height: number;
  /** Height of one band of stars, usually the screen height. */
  bandHeight: number;
  accent: string;
}) {
  const { palette, colors } = useTheme();
  if (width < 1 || height < 1 || bandHeight < 1) return null;

  const cool = palette.secondary;
  const warm = palette.detail;
  // Lit theme tones carry the sky; the skill color only tints a faint nebula and a few stars.
  const lit = palette.primaryBright;
  const glow = palette.figure;
  const ink = colors.text;
  // Deep space: the theme's darkest tones pulled toward its primary and a touch of violet.
  const violet = mixHex(palette.primary, '#8A5CFF', 0.6);
  const deep = mixHex(palette.abyss, '#05030F', 0.5);
  const dusk = mixHex(palette.night, violet, 0.22);
  const starlight = mixHex(glow, '#FFFFFF', 0.55);
  const rose = mixHex(violet, '#FF7AD9', 0.4);
  const bands = Math.ceil(height / bandHeight);
  const nebula = Math.max(width, bandHeight);
  // Celestial dome: meridians fanning out from a pole above the first screen, fading as they fall.
  const poleX = width / 2;
  const poleY = -bandHeight * 0.3;
  const domeEnd = bandHeight * 1.3;

  return (
    <View pointerEvents="none" style={[styles.sky, { width, height }]}>
      <Svg width={width} height={height}>
        <Defs>
          <SvgLinearGradient id="skill-space" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={deep} stopOpacity={0.92} />
            <Stop offset="0.5" stopColor={dusk} stopOpacity={0.88} />
            <Stop offset="1" stopColor={deep} stopOpacity={0.92} />
          </SvgLinearGradient>
          <SvgLinearGradient id="skill-dome" x1="0" y1="0" x2="0" y2={domeEnd} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={starlight} stopOpacity={0.2} />
            <Stop offset="0.55" stopColor={lit} stopOpacity={0.1} />
            <Stop offset="1" stopColor={lit} stopOpacity={0} />
          </SvgLinearGradient>
          <RadialGradient id="skill-nebula-a" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={cool} stopOpacity={0.16} />
            <Stop offset="1" stopColor={cool} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="skill-nebula-c" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={warm} stopOpacity={0.12} />
            <Stop offset="1" stopColor={warm} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="skill-milky-body" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={violet} stopOpacity={0.3} />
            <Stop offset="0.55" stopColor={lit} stopOpacity={0.1} />
            <Stop offset="1" stopColor={lit} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="skill-milky-core" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={starlight} stopOpacity={0.26} />
            <Stop offset="0.6" stopColor={glow} stopOpacity={0.08} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="skill-milky-lane" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={deep} stopOpacity={0.55} />
            <Stop offset="1" stopColor={deep} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="skill-milky-rose" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={rose} stopOpacity={0.18} />
            <Stop offset="1" stopColor={rose} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="skill-milky-accent" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={accent} stopOpacity={0.16} />
            <Stop offset="1" stopColor={accent} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="skill-star-halo" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={starlight} stopOpacity={0.55} />
            <Stop offset="0.25" stopColor={glow} stopOpacity={0.18} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="skill-star-spike" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
            <Stop offset="0.3" stopColor={starlight} stopOpacity={0.4} />
            <Stop offset="1" stopColor={starlight} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#skill-space)" />
        <G>
          {[0.42, 0.68, 0.98, 1.3].map((ring) => (
            <Circle
              key={ring}
              cx={poleX}
              cy={poleY}
              r={bandHeight * ring}
              fill="none"
              stroke="url(#skill-dome)"
              strokeWidth={1}
            />
          ))}
          {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((step) => (
            <Path
              key={step}
              d={`M ${poleX} ${poleY} Q ${poleX + step * width * 0.42} ${bandHeight * 0.4} ${poleX + step * width * 0.3} ${domeEnd}`}
              fill="none"
              stroke="url(#skill-dome)"
              strokeWidth={step === 0 ? 1.2 : 0.8}
            />
          ))}
          {[25, 45, 65, 90, 115, 135, 155].map((degrees) => {
            const angle = (degrees * Math.PI) / 180;
            return (
              <Circle
                key={degrees}
                cx={poleX + Math.cos(angle) * bandHeight * 0.68}
                cy={poleY + Math.sin(angle) * bandHeight * 0.68}
                r={1.6}
                fill={withAlpha(starlight, 0.45)}
              />
            );
          })}
        </G>
        {Array.from({ length: bands }, (_, band) => {
          const top = band * bandHeight;
          const { stars, links, dust, bright, body, core, lanes, rose: roseClouds } = bandSky(band);
          // Alternate the nebula sides from one band to the next, so the halos read as one sky.
          const flip = band % 2 === 1;
          const cloud = (item: Cloud, index: number, fill: string, key: string) => {
            const point = milkyPoint(band, item.t, item.across, width, bandHeight);
            return (
              <Ellipse
                key={`${key}-${index}`}
                cx={point.x}
                cy={point.y}
                rx={item.length * bandHeight}
                ry={item.thickness * bandHeight}
                fill={fill}
                transform={`rotate(${point.angle} ${point.x} ${point.y})`}
              />
            );
          };
          const accentCloud = body[Math.floor(body.length / 2)];
          return (
            <G key={band}>
              <Circle
                cx={width * (flip ? 0.85 : 0.15)}
                cy={top + bandHeight * 0.75}
                r={nebula * 0.34}
                fill="url(#skill-nebula-a)"
              />
              <Circle
                cx={width * (flip ? 0.15 : 0.85)}
                cy={top + bandHeight * 0.22}
                r={nebula * 0.28}
                fill="url(#skill-nebula-c)"
              />
              {body.map((item, index) => cloud(item, index, 'url(#skill-milky-body)', 'body'))}
              {roseClouds.map((item, index) => cloud(item, index, 'url(#skill-milky-rose)', 'rose'))}
              {accentCloud
                ? cloud(
                    { ...accentCloud, length: accentCloud.length * 1.3, thickness: accentCloud.thickness * 1.4 },
                    0,
                    'url(#skill-milky-accent)',
                    'accent',
                  )
                : null}
              {core.map((item, index) => cloud(item, index, 'url(#skill-milky-core)', 'core'))}
              {lanes.map((item, index) => cloud(item, index, 'url(#skill-milky-lane)', 'lane'))}
              {dust.map((speck, index) => {
                const point = speck.free
                  ? { x: speck.t * width, y: top + speck.across * bandHeight }
                  : milkyPoint(band, speck.t, speck.across, width, bandHeight);
                return (
                  <Circle
                    key={`dust-${index}`}
                    cx={point.x}
                    cy={point.y}
                    r={speck.r}
                    fill={withAlpha(index % 7 === 0 ? lit : index % 5 === 0 ? glow : starlight, speck.glow)}
                  />
                );
              })}
              {links.map(([from, to]) => {
                const a = stars[from];
                const b = stars[to];
                if (!a || !b) return null;
                return (
                  <Line
                    key={`${from}-${to}`}
                    x1={a.x * width}
                    y1={top + a.y * bandHeight}
                    x2={b.x * width}
                    y2={top + b.y * bandHeight}
                    stroke={withAlpha(starlight, 0.18)}
                    strokeWidth={0.8}
                  />
                );
              })}
              {stars.map((star, index) => {
                const tone =
                  index % 11 === 0
                    ? accent
                    : index % 5 === 0
                      ? warm
                      : index % 3 === 0
                        ? glow
                        : index % 4 === 0
                          ? lit
                          : index % 2 === 0
                            ? cool
                            : ink;
                return (
                  <Circle
                    key={index}
                    cx={star.x * width}
                    cy={top + star.y * bandHeight}
                    r={star.r}
                    fill={withAlpha(tone, star.glow)}
                  />
                );
              })}
              {bright.map((star, index) => {
                const x = star.x * width;
                const y = top + star.y * bandHeight;
                const spike = star.r * 1.7;
                return (
                  <G key={`bright-${index}`} opacity={star.glow}>
                    <Circle cx={x} cy={y} r={star.r * 1.6} fill="url(#skill-star-halo)" />
                    <Ellipse cx={x} cy={y} rx={spike} ry={0.9} fill="url(#skill-star-spike)" />
                    <Ellipse cx={x} cy={y} rx={0.9} ry={spike} fill="url(#skill-star-spike)" />
                    {index % 2 === 0 ? (
                      <G transform={`rotate(45 ${x} ${y})`}>
                        <Ellipse cx={x} cy={y} rx={spike * 0.45} ry={0.6} fill="url(#skill-star-spike)" />
                        <Ellipse cx={x} cy={y} rx={0.6} ry={spike * 0.45} fill="url(#skill-star-spike)" />
                      </G>
                    ) : null}
                    <Circle cx={x} cy={y} r={1.5} fill="#FFFFFF" />
                  </G>
                );
              })}
            </G>
          );
        })}
      </Svg>
      <ConstellationShimmer width={width} height={height} bandHeight={bandHeight} bands={bands} color={starlight} />
      {/* Only the bottom of each ring is on screen, so three lights share a ring to keep one in view. */}
      {[0.68, 0.98].flatMap((ring, index) =>
        [0, 120, 240].map((offset) => (
          <OrbitMote
            key={`${ring}-${offset}`}
            cx={poleX}
            cy={poleY}
            radius={bandHeight * ring}
            duration={index === 0 ? 70000 : 110000}
            phase={(index === 0 ? 20 : -60) + offset}
            clockwise={index === 0}
            color={index === 0 ? starlight : warm}
          />
        )),
      )}
      {Array.from({ length: bands }, (_, band) =>
        bandSky(band).bright.map((star, index) => (
          <PulsingStar
            key={`pulse-${band}-${index}`}
            x={star.x * width}
            y={band * bandHeight + star.y * bandHeight}
            size={star.r * 3.2}
            color={index % 3 === 0 ? warm : glow}
            seed={band * 50 + index}
          />
        )),
      )}
      {/* Two streams over the screen the tree opens on, one for each further screen of sky. */}
      {Array.from({ length: bands + 1 }, (_, stream) => {
        const band = Math.max(0, stream - 1);
        return (
          <View key={stream} pointerEvents="none" style={[styles.band, { top: band * bandHeight, width, height: bandHeight }]}>
            <ShootingStar width={width} height={bandHeight} color={ink} seed={stream} pause={stream === 0 ? 3500 : 5500} />
          </View>
        );
      })}
      {Array.from({ length: bands }, (_, band) =>
        bandSky(band).stars.map((star, index) =>
          index % TWINKLE_EVERY === 0 ? (
            <TwinklingStar
              key={`${band}-${index}`}
              x={star.x * width}
              y={band * bandHeight + star.y * bandHeight}
              color={index % 3 === 0 ? glow : index % 2 === 0 ? lit : ink}
              seed={band * 100 + index}
            />
          ) : null,
        ),
      )}
    </View>
  );
}

/**
 * Memoised: the sky is one large SVG and its props are plain numbers and a colour, so a parent
 * re-render (an onboarding demo ticking above it) never redraws it.
 */
export const SkillTreeSky = memo(SkillTreeSkyView);

/** One star in this many twinkles; the rest stay still so the sky stays calm. */
const TWINKLE_EVERY = 5;
const nativeDriver = Platform.OS !== 'web';

/** Small glowing dot that slowly brightens and fades, each on its own rhythm. Still when motion is reduced. */
function TwinklingStar({ x, y, color, seed }: { x: number; y: number; color: string; seed: number }) {
  const reduced = useReducedMotion();
  const [glow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const duration = 1600 + unit(seed + 7) * 1800;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(unit(seed + 13) * 4000),
        Animated.timing(glow, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: nativeDriver,
        }),
        Animated.timing(glow, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: nativeDriver,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glow, reduced, seed]);
  if (reduced) return null;
  return (
    <Animated.View
      style={[
        styles.twinkle,
        {
          left: x - 4,
          top: y - 4,
          backgroundColor: color,
          boxShadow: `0 0 6px 1px ${withAlpha(color, 0.5)}`,
          opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.7] }),
          transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.1] }) }],
        },
      ]}
    />
  );
}

/**
 * A streak of light crossing the sky now and then, each pass from a new spot, falling left or right,
 * with its own speed and tail. `seed` keeps several streams out of step.
 */
function ShootingStar({
  width,
  height,
  color,
  seed,
  pause,
}: {
  width: number;
  height: number;
  color: string;
  seed: number;
  /** Shortest wait between two passes, in ms; up to as much again is added at random. */
  pause: number;
}) {
  const reduced = useReducedMotion();
  const [run] = useState(() => new Animated.Value(0));
  const [pass, setPass] = useState(0);
  const key = seed * 97 + pass;
  useEffect(() => {
    if (reduced) return;
    run.setValue(0);
    const anim = Animated.sequence([
      Animated.delay(pause + unit(key + 3) * pause),
      Animated.timing(run, {
        toValue: 1,
        duration: 650 + unit(key + 5) * 650,
        easing: Easing.out(Easing.quad),
        useNativeDriver: nativeDriver,
      }),
    ]);
    anim.start(({ finished }) => {
      if (finished) setPass((current) => current + 1);
    });
    return () => anim.stop();
  }, [key, pause, reduced, run]);
  if (reduced) return null;
  // Direction of travel, downward: either falling left (140–165°) or falling right (15–40°).
  const toLeft = unit(key + 7) < 0.6;
  const angle = toLeft ? 140 + unit(key + 9) * 25 : 15 + unit(key + 9) * 25;
  const radians = (angle * Math.PI) / 180;
  const startX = width * (toLeft ? 0.35 + unit(key + 11) * 0.6 : 0.05 + unit(key + 11) * 0.6);
  const startY = height * (0.03 + unit(key + 17) * 0.8);
  const travel = Math.min(width, 300) * (0.45 + unit(key + 19) * 0.35);
  const tail = 48 + unit(key + 23) * 50;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.streak,
        {
          width: tail,
          left: startX,
          top: startY,
          opacity: run.interpolate({ inputRange: [0, 0.12, 0.7, 1], outputRange: [0, 1, 0.75, 0] }),
          transform: [
            { translateX: run.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(radians) * travel] }) },
            { translateY: run.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(radians) * travel] }) },
            // The bright head is the view's left end: turn it to face the way it travels.
            { rotate: `${angle + 180}deg` },
          ],
        },
      ]}
    >
      <LinearGradient
        colors={[withAlpha(color, 1), withAlpha(color, 0.35), withAlpha(color, 0)]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.streakHead, { backgroundColor: color, boxShadow: `0 0 6px 2px ${withAlpha(color, 0.7)}` }]} />
    </Animated.View>
  );
}

/** Soft halo breathing slowly around one of the bright stars. */
function PulsingStar({ x, y, size, color, seed }: { x: number; y: number; size: number; color: string; seed: number }) {
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const duration = 2200 + unit(seed + 3) * 2200;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(unit(seed + 5) * 2500),
        Animated.timing(pulse, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
        Animated.timing(pulse, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduced, seed]);
  if (reduced) return null;
  return (
    <Animated.View
      style={[
        styles.pulse,
        {
          left: x - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: withAlpha(color, 0.18),
          boxShadow: `0 0 ${size * 0.6}px ${size * 0.15}px ${withAlpha(color, 0.45)}`,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.65] }),
          transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.2] }) }],
        },
      ]}
    />
  );
}

/** A small light travelling round one of the dome's rings, like a planet on the celestial sphere. */
function OrbitMote({
  cx,
  cy,
  radius,
  duration,
  phase,
  clockwise,
  color,
}: {
  cx: number;
  cy: number;
  radius: number;
  duration: number;
  /** Starting angle in degrees, 0 at the bottom of the ring. */
  phase: number;
  clockwise: boolean;
  color: string;
}) {
  const reduced = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(turn, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: nativeDriver }),
    );
    loop.start();
    return () => loop.stop();
  }, [duration, reduced, turn]);
  if (reduced) return null;
  const end = clockwise ? phase + 360 : phase - 360;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: cx - radius,
        top: cy - radius,
        width: radius * 2,
        height: radius * 2,
        transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: [`${phase}deg`, `${end}deg`] }) }],
      }}
    >
      <View
        style={[
          styles.mote,
          { left: radius - 2.5, top: radius * 2 - 2.5, backgroundColor: color, boxShadow: `0 0 8px 2px ${withAlpha(color, 0.6)}` },
        ]}
      />
    </Animated.View>
  );
}

/** Constellation lines drawn once more on top, fading in and out very slowly. */
function ConstellationShimmer({
  width,
  height,
  bandHeight,
  bands,
  color,
}: {
  width: number;
  height: number;
  bandHeight: number;
  bands: number;
  color: string;
}) {
  const reduced = useReducedMotion();
  const [light] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(light, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: nativeDriver,
        }),
        Animated.timing(light, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: nativeDriver,
        }),
        Animated.delay(1200),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [light, reduced]);
  if (reduced) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(light, 0.95) }]}>
      <Svg width={width} height={height}>
        {Array.from({ length: bands }, (_, band) => {
          const top = band * bandHeight;
          const { stars, links } = bandSky(band);
          return links.map(([from, to]) => {
            const a = stars[from];
            const b = stars[to];
            if (!a || !b) return null;
            return (
              <Line
                key={`${band}-${from}-${to}`}
                x1={a.x * width}
                y1={top + a.y * bandHeight}
                x2={b.x * width}
                y2={top + b.y * bandHeight}
                stroke={withAlpha(color, 0.5)}
                strokeWidth={1.1}
              />
            );
          });
        })}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sky: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' },
  streak: { position: 'absolute', height: 2, borderRadius: 1 },
  streakHead: { position: 'absolute', left: -1, top: -0.5, width: 3, height: 3, borderRadius: 1.5 },
  pulse: { position: 'absolute' },
  band: { position: 'absolute', left: 0 },
  mote: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5 },
  twinkle: { position: 'absolute', width: 6, height: 6, borderRadius: 3 },
});
