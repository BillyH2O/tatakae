import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaskedView from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import { type ComponentType, type ReactElement, type ReactNode, useEffect, useId, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useScreenActive } from '../../hooks/useScreenActive';
import { effectForHolographicTone, playUiEffect } from '../audio/playUiEffect';
import { holoSchemePaint, type HoloScheme } from './holoSchemes';
import { mixHex, withAlpha } from '../theme/color';
import type { Palette } from '../theme/palettes';
import { useTheme } from '../theme/ThemeProvider';
import type { ThemeColors } from '../theme/tokens';
import { homeStage, rpgFont, rpgType } from '../theme/tokens';

/** Horizontal reach of each pointed end. */
const POINT = 20;
/** Room left outside the frame for the side spikes. */
const SPIKE = 7;

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** Wider CTA for session setup; default is the compact home button. */
  variant?: 'home' | 'wide';
  /** Full-width hero CTA on the home screen. */
  fullWidth?: boolean;
  /** Overrides height; default matches the home dock Start focus button. */
  height?: number;
  /**
   * `background` fills with the shell surfaces. `active` is a frosted glass tint in
   * `palette.secondary` over `palette.text`, matching the active footer icon color.
   */
  tone?: 'background' | 'active' | 'danger';
  /** Shows a play triangle before the label (setup screen). Hides the trailing chevron. */
  showPlayIcon?: boolean;
  /** Element drawn after the label (e.g. the app emblem on Home). */
  trailing?: ReactNode;
  loading?: boolean;
  /**
   * `glass` is the frosted tint. `vivid` fills the frame with the tone color, lit from above.
   * `pulse` is vivid with an outer glow that breathes, for the one action a screen waits on.
   */
  finish?: HolographicFinish;
  /** Color recipe built on `secondary`; overrides `tone` and `finish` colors when set. */
  scheme?: HoloScheme;
  /** A spark of light that runs around the frame. */
  edgeLight?: boolean;
  /**
   * Frosted glass like the Home quest card: the wallpaper is blurred inside the frame and the
   * fill keeps its colours but lets that blur show through. On by default for dark fills
   * (light ink); bright fills with dark ink stay opaque so the label keeps its contrast.
   */
  frost?: boolean;
  /** Softens the press sound (0-1); 1 by default. */
  soundGain?: number;
}

/** Fill opacity in `frost`: the same see-through tint as the Home quest card. */
const FROST_FILL = 0.6;

/** The package's class typings do not satisfy React 19's JSX checks; same cast as the Home dock. */
const Masked = MaskedView as unknown as ComponentType<{
  style?: ViewStyle;
  pointerEvents?: 'none';
  maskElement: ReactElement;
  children: ReactNode;
}>;

/** Blurred backdrop cut to the hex frame (CSS clip on web, an SVG mask on native). */
function FrostBackdrop({ d, width, height }: { d: string; width: number; height: number }) {
  if (Platform.OS === 'web') {
    return (
      <BlurView
        intensity={30}
        tint="dark"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { clipPath: `path('${d}')` } as ViewStyle]}
      />
    );
  }
  return (
    <Masked
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      maskElement={
        <Svg width={width} height={height}>
          <Path d={d} fill="#000000" />
        </Svg>
      }
    >
      <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
    </Masked>
  );
}

export type HolographicFinish = 'glass' | 'vivid' | 'pulse';

function hexagon(width: number, height: number, inset: number): string {
  const top = inset;
  const bottom = height - inset;
  const mid = height / 2;
  const left = SPIKE + inset;
  const right = width - SPIKE - inset;
  return `M ${left + POINT} ${top} H ${right - POINT} L ${right} ${mid} L ${right - POINT} ${bottom} H ${left + POINT} L ${left} ${mid} Z`;
}

function Gem({
  x,
  y,
  r = 3.2,
  color,
  highlight,
}: {
  x: number;
  y: number;
  r?: number;
  color: string;
  highlight: string;
}) {
  const inner = r * 0.42;
  return (
    <G>
      <Polygon points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`} fill={color} />
      <Polygon
        points={`${x},${y - inner} ${x + inner},${y} ${x},${y + inner} ${x - inner},${y}`}
        fill={highlight}
        fillOpacity={0.85}
      />
    </G>
  );
}

/** Centre ornament on the top or bottom edge: a gem flanked by two short strokes. */
function EdgeOrnament({ x, y, color, highlight }: { x: number; y: number; color: string; highlight: string }) {
  return (
    <G>
      <Path d={`M ${x - 16} ${y} H ${x - 6} M ${x + 6} ${y} H ${x + 16}`} stroke={color} strokeWidth={1} />
      <Gem x={x} y={y} r={3.6} color={color} highlight={highlight} />
    </G>
  );
}

/** Pointed end outside the frame: a thin line ending on a small gem. */
function SideSpike({
  x,
  dir,
  height,
  color,
  highlight,
}: {
  x: number;
  dir: 1 | -1;
  height: number;
  color: string;
  highlight: string;
}) {
  const y = height / 2;
  return (
    <G>
      <Path d={`M ${x} ${y} H ${x + dir * (SPIKE - 1)}`} stroke={color} strokeWidth={1} />
      <Gem x={x + dir * (SPIKE - 2)} y={y} r={2.6} color={color} highlight={highlight} />
    </G>
  );
}

function StarEmblem({ id, core, glow, highlight }: { id: string; core: string; glow: string; highlight: string }) {
  return (
    <Svg width={34} height={34} viewBox="0 0 34 34">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={glow} stopOpacity={0.75} />
          <Stop offset="0.55" stopColor={core} stopOpacity={0.25} />
          <Stop offset="1" stopColor={core} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={17} cy={17} r={16} fill={`url(#${id})`} />
      <Path
        d="M17 2.5 L19.1 14.9 L31.5 17 L19.1 19.1 L17 31.5 L14.9 19.1 L2.5 17 L14.9 14.9 Z"
        fill={core}
        opacity={0.55}
      />
      <Path d="M17 5 L18.5 15.5 L29 17 L18.5 18.5 L17 29 L15.5 18.5 L5 17 L15.5 15.5 Z" fill={glow} />
      <Path d="M17 9 L17.9 16.1 L25 17 L17.9 17.9 L17 25 L16.1 17.9 L9 17 L16.1 16.1 Z" fill={highlight} />
      <Path d="M11 11 L17 15 L23 11 L19 17 L23 23 L17 19 L11 23 L15 17 Z" fill={highlight} opacity={0.35} />
    </Svg>
  );
}

/** Perimeter of `hexagon(width, height, inset)`. */
function hexagonLength(width: number, height: number, inset: number): number {
  const flat = width - 2 * (SPIKE + inset) - 2 * POINT;
  const slant = Math.hypot(POINT, height / 2 - inset);
  return 2 * flat + 4 * slant;
}

/**
 * Short bright dash travelling once around the frame per cycle, with a soft wake. Driven by a
 * listener rather than an animated SVG component, which leaks a `collapsable` attribute on web.
 */
function EdgeSpark({
  d,
  length,
  progress,
  color,
}: {
  d: string;
  length: number;
  progress: Animated.Value;
  color: string;
}) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = progress.addListener(({ value }) => setT(value));
    return () => progress.removeListener(id);
  }, [progress]);
  const head = 46;
  const offset = length * (1 - t);
  const opacity = t < 0.06 ? t / 0.06 : t > 0.94 ? (1 - t) / 0.06 : 1;
  return (
    <G>
      <Path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray={[head * 1.8, length]}
        strokeDashoffset={offset}
        opacity={opacity * 0.35}
      />
      <Path
        d={d}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray={[head, length]}
        strokeDashoffset={offset}
        opacity={opacity}
      />
    </G>
  );
}

function Chevron({ color }: { color: string }) {
  return (
    <Svg width={12} height={18} viewBox="0 0 12 18">
      <Path
        d="M3 2.5 L9.5 9 L3 15.5"
        stroke={color}
        strokeWidth={1.6}
        fill="none"
        strokeLinejoin="miter"
        opacity={0.9}
      />
    </Svg>
  );
}

/** Holographic action button: hex frame and fill use the active theme palette only. */
export function HolographicGameButton({
  label,
  trailing,
  onPress,
  disabled,
  accessibilityLabel,
  variant = 'home',
  fullWidth,
  height,
  tone = 'background',
  showPlayIcon,
  loading,
  finish = 'glass',
  scheme,
  edgeLight = false,
  frost: frostProp,
  soundGain = 1,
}: Props) {
  const { palette, colors: theme } = useTheme();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const fillId = `hgFill${rawId}`;
  const starId = `hgStar${rawId}`;
  const [width, setWidth] = useState(0);
  const [lit, setLit] = useState(false);
  const [scale] = useState(() => new Animated.Value(1));
  const nativeDriver = Platform.OS !== 'web';
  const inactive = Boolean(disabled || loading);
  const screenActive = useScreenActive();
  const reducedMotion = useReducedMotion();

  const pressIn = () => {
    if (inactive) return;
    setLit(true);
    Animated.timing(scale, {
      toValue: 0.975,
      duration: 90,
      useNativeDriver: nativeDriver,
    }).start();
  };
  const pressOut = () => {
    setLit(false);
    Animated.timing(scale, {
      toValue: 1,
      duration: 180,
      useNativeDriver: nativeDriver,
    }).start();
  };

  const vivid = finish !== 'glass' || scheme != null;
  const pulsing = finish === 'pulse' && !inactive;
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!pulsing) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 1100,
          useNativeDriver: nativeDriver,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 1100,
          useNativeDriver: nativeDriver,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulsing, breath, nativeDriver]);

  const isActive = tone === 'active';
  const isDanger = tone === 'danger';
  const accent = isDanger ? theme.danger : isActive ? palette.secondary : palette.detail;
  const ornament = accent;
  const glowStroke = isDanger ? theme.danger : isActive ? palette.secondary : lit ? theme.actionBright : theme.action;
  const hairline = isDanger ? theme.danger : isActive ? palette.secondary : theme.actionBright;
  const innerFrame = isDanger ? theme.danger : isActive ? palette.secondary : palette.detail;
  const starCore = isDanger ? theme.danger : isActive ? palette.secondary : theme.actionBright;
  const starGlow = isDanger ? withAlpha(theme.danger, 0.85) : isActive ? palette.primaryBright : theme.crystal;
  const starHighlight = palette.text;
  const toneColor = isDanger ? theme.danger : isActive ? palette.secondary : palette.primary;
  // A vivid fill is bright: dark ink reads better than white on it, whatever the palette.
  const labelColor = vivid ? theme.bg : theme.text;
  const labelGlow = vivid ? withAlpha('#FFFFFF', 0.55) : withAlpha(theme.figure, 0.9);
  const buttonHeight = height ?? homeStage.button.height;
  const paint = scheme ? holoSchemePaint(scheme, palette, lit) : null;
  const frost = frostProp ?? (paint ? paint.ink !== palette.bg : !vivid);

  const [spark] = useState(() => new Animated.Value(0));
  // The spark is JS-driven (one SVG render per frame, forever): it only runs while its screen is
  // on display, and not at all for reduced motion.
  const sparking = edgeLight && !inactive && screenActive && !reducedMotion;
  useEffect(() => {
    if (!sparking) return;
    spark.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(spark, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.delay(900),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sparking, spark]);
  const scaleStyle = fullWidth ? styles.scaleFull : variant === 'wide' ? styles.scaleWide : styles.scaleHome;

  return (
    <Animated.View style={[scaleStyle, inactive && styles.disabled, { transform: [{ scale }] }]}>
      <Pressable
        onPress={() => {
          playUiEffect(effectForHolographicTone(tone), soundGain);
          onPress();
        }}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={inactive}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={[styles.hit, { height: buttonHeight }]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        aria-disabled={inactive}
      >
        {frost && width > 0 ? (
          <FrostBackdrop d={hexagon(width, buttonHeight, 3)} width={width} height={buttonHeight} />
        ) : null}
        {width > 0 ? (
          <Svg width={width} height={buttonHeight} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient
                id={fillId}
                x1="0"
                y1="0"
                x2={paint?.horizontal ? '1' : '0'}
                y2={paint?.horizontal ? '0' : '1'}
              >
                {(paint ? paint.stops : vivid ? vividStops(toneColor, lit) : fillStops(tone, palette, theme, lit)).map(
                  (stop) => (
                    <Stop
                      key={stop.offset}
                      offset={stop.offset}
                      stopColor={stop.color}
                      stopOpacity={frost ? stop.opacity * (lit ? FROST_FILL + 0.15 : FROST_FILL) : stop.opacity}
                    />
                  ),
                )}
              </LinearGradient>
            </Defs>
            <Path
              d={hexagon(width, buttonHeight, 2)}
              fill="none"
              stroke={paint ? paint.halo : vivid ? toneColor : glowStroke}
              strokeWidth={vivid ? 7 : lit ? 6 : 4}
              opacity={vivid ? (lit ? 0.75 : 0.5) : lit ? 0.5 : 0.3}
            />
            <Path
              d={hexagon(width, buttonHeight, 3)}
              fill={`url(#${fillId})`}
              stroke={paint?.frame ?? innerFrame}
              strokeWidth={paint ? 1.6 : 1.1}
              opacity={0.95}
            />
            <Path
              d={hexagon(width, buttonHeight, 6.5)}
              fill="none"
              stroke={paint?.innerLine ?? glowStroke}
              strokeWidth={1.2}
              opacity={lit ? 1 : 0.85}
            />
            <Path
              d={hexagon(width, buttonHeight, 9)}
              fill="none"
              stroke={paint?.hairline ?? (vivid ? '#FFFFFF' : hairline)}
              strokeWidth={vivid ? 0.8 : 0.5}
              opacity={vivid ? 0.5 : 0.45}
            />
            <EdgeOrnament x={width / 2} y={3} color={paint?.ornament ?? ornament} highlight={starHighlight} />
            <EdgeOrnament
              x={width / 2}
              y={buttonHeight - 3}
              color={paint?.ornament ?? ornament}
              highlight={starHighlight}
            />
            <SideSpike
              x={SPIKE + 3}
              dir={-1}
              height={buttonHeight}
              color={paint?.ornament ?? ornament}
              highlight={starHighlight}
            />
            <SideSpike
              x={width - SPIKE - 3}
              dir={1}
              height={buttonHeight}
              color={paint?.ornament ?? ornament}
              highlight={starHighlight}
            />
            {sparking ? (
              <EdgeSpark
                d={hexagon(width, buttonHeight, 3)}
                length={hexagonLength(width, buttonHeight, 3)}
                progress={spark}
                color={paint?.innerLine ?? mixHex(toneColor, '#FFFFFF', 0.5)}
              />
            ) : null}
          </Svg>
        ) : null}
        {pulsing && width > 0 ? (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: breath }]} pointerEvents="none">
            <Svg width={width} height={buttonHeight}>
              <Path
                d={hexagon(width, buttonHeight, 1)}
                fill="none"
                stroke={toneColor}
                strokeWidth={10}
                opacity={0.35}
              />
              <Path
                d={hexagon(width, buttonHeight, 2)}
                fill="none"
                stroke={mixHex(toneColor, '#FFFFFF', 0.5)}
                strokeWidth={2}
              />
            </Svg>
          </Animated.View>
        ) : null}
        <View style={[styles.row, fullWidth && styles.rowFull]} pointerEvents="none">
          <View style={fullWidth ? styles.side : undefined}>
            <StarEmblem
              id={starId}
              core={paint?.starCore ?? starCore}
              glow={paint?.starGlow ?? starGlow}
              highlight={starHighlight}
            />
          </View>
          {showPlayIcon ? (
            <MaterialCommunityIcons
              name="play"
              size={18}
              color={isDanger ? theme.danger : isActive ? theme.secondary : theme.actionBright}
              style={styles.play}
            />
          ) : null}
          <Text
            style={[
              styles.label,
              fullWidth && styles.labelFull,
              {
                color: paint?.ink ?? labelColor,
                textShadowColor: paint?.inkGlow ?? labelGlow,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            maxFontSizeMultiplier={1.3}
          >
            {label}
          </Text>
          {trailing}
          <View style={fullWidth ? styles.side : undefined}>
            {!showPlayIcon && tone === 'background' ? <Chevron color={paint?.ink ?? labelColor} /> : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

interface FillStop {
  readonly offset: string;
  readonly color: string;
  readonly opacity: number;
}

/** Solid tone color, lighter at the top edge and deeper at the bottom. */
function vividStops(color: string, lit: boolean): readonly FillStop[] {
  return [
    {
      offset: '0',
      color: mixHex(color, '#FFFFFF', lit ? 0.55 : 0.42),
      opacity: 1,
    },
    { offset: '0.45', color, opacity: 1 },
    { offset: '1', color: mixHex(color, '#000000', 0.32), opacity: 1 },
  ];
}

/** Shell surfaces, frosted secondary glass, or danger red (pause abandon). */
function fillStops(
  tone: 'background' | 'active' | 'danger',
  palette: Palette,
  theme: ThemeColors,
  lit: boolean,
): readonly FillStop[] {
  if (tone === 'danger') {
    return [
      { offset: '0', color: palette.text, opacity: lit ? 0.58 : 0.48 },
      { offset: '0.42', color: theme.danger, opacity: lit ? 0.52 : 0.42 },
      { offset: '1', color: palette.text, opacity: lit ? 0.4 : 0.3 },
    ];
  }
  if (tone === 'active') {
    return [
      { offset: '0', color: palette.text, opacity: lit ? 0.72 : 0.58 },
      { offset: '0.42', color: palette.secondary, opacity: lit ? 0.36 : 0.26 },
      { offset: '1', color: palette.text, opacity: lit ? 0.44 : 0.32 },
    ];
  }
  return [
    { offset: '0', color: palette.selected, opacity: lit ? 1 : 0.95 },
    { offset: '0.55', color: palette.night, opacity: 0.95 },
    { offset: '1', color: palette.bg, opacity: 0.97 },
  ];
}

const styles = StyleSheet.create({
  scaleHome: { width: 'auto', maxWidth: '100%', alignSelf: 'center' },
  scaleWide: { width: 'auto', maxWidth: '100%', alignSelf: 'center' },
  scaleFull: { width: '100%', alignSelf: 'stretch' },
  play: { marginLeft: -2 },
  disabled: { opacity: 0.5 },
  hit: { justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: SPIKE + 22,
    paddingRight: SPIKE + 26,
  },
  rowFull: { paddingLeft: SPIKE + 10, paddingRight: SPIKE + 10 },
  side: { width: 34, alignItems: 'center', justifyContent: 'center' },
  label: {
    ...rpgType.button,
    fontWeight: '600',
    textAlign: 'center',
    fontFamily: rpgFont.button,
    textTransform: 'uppercase',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  labelFull: { flex: 1 },
});
