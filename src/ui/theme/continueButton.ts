import type { TextStyle, ViewStyle } from 'react-native';

import { mixHex, withAlpha } from './color';
import { font } from './fonts';
import type { Palette } from './palettes';
import { colors, type ThemeColors } from './tokens';

/**
 * Visual specification of the quest pill button, measured from the reference silhouette.
 * Every color, size, and timing used by that button lives here.
 */
export const continueButton = {
  shape: {
    /** Border-to-border width divided by height, excluding the halo. */
    aspect: 5,
    /** Halo padding as a fraction of the pill height, so the glow is not clipped. */
    glowSpread: 0.2,
    /** Crisp pale-cyan stroke, as a fraction of pill height. */
    outlineRatio: 0.014,
    /** Dark band just inside the outline, as a fraction of pill height. */
    bandRatio: 0.026,
  },
  color: {
    core: colors.bg,
    coreTop: colors.night,
    coreBottom: colors.nightRaised,
    rim: colors.actionBright,
    band: colors.abyss,
    outline: colors.figure,
    bloom: colors.figure,
    glow: colors.actionBright,
    facet: colors.crystal,
    hotspotCore: colors.text,
    hotspotMid: colors.crystal,
    hotspotEdge: colors.figure,
  },
  rim: {
    /** How far the perimeter light reaches inward, as a fraction of pill height. */
    depthRatio: 0.24,
    edgeOpacity: 0.55,
    /** Concentric strokes that build the rim light; higher falloff fades faster toward the center. */
    steps: 8,
    falloff: 1.6,
  },
  glow: {
    shadow: `0 0 18px 1px ${withAlpha(colors.actionBright, 0.75)}`,
    shadowFocused: `0 0 22px 3px ${withAlpha(colors.figure, 0.65)}`,
    /** Soft rings hugging the outline. `expand` and `widthRatio` are fractions of pill height. */
    layers: [
      { id: 'outer', expand: 0.05, opacity: 0.1, widthRatio: 0.1 },
      { id: 'inner', expand: 0.02, opacity: 0.32, widthRatio: 0.04 },
    ],
  },
  bloom: { opacity: 0.6, widthScale: 3 },
  /**
   * Faint diagonal bands inside each rounded end. Points are in pill heights from that end's
   * outer edge, top then bottom, so the bands keep their angle at any width.
   */
  facets: [
    { id: 'near', top: [0.42, 0.72], bottom: [0.86, 1.16], opacity: 0.032 },
    { id: 'far', top: [0.86, 1.04], bottom: [1.3, 1.48], opacity: 0.022 },
  ],
  highlights: [
    { id: 'left', cx: 0, cy: 0.5, rx: 0.05, ry: 0.085 },
    { id: 'right', cx: 1, cy: 0.5, rx: 0.05, ry: 0.085 },
    { id: 'top', cx: 0.5, cy: 0, rx: 0.1, ry: 0.045 },
    { id: 'bottom', cx: 0.5, cy: 1, rx: 0.1, ry: 0.045 },
  ],
  hotspot: [
    { offset: '0', color: colors.text, opacity: 1 },
    { offset: '0.22', color: colors.crystal, opacity: 0.95 },
    { offset: '0.5', color: colors.figure, opacity: 0.5 },
    { offset: '1', color: colors.figure, opacity: 0 },
  ],
  icon: {
    /** Circle diameter as a fraction of pill height (reference ≈ 0.41). */
    diameterRatio: 0.411,
    viewBox: 100,
    circle: colors.crystal,
    circleHighlight: colors.text,
    glyph: colors.bg,
    strokeWidth: 11,
    armInset: 27,
    lineCap: 'round' as const,
  },
  label: {
    color: colors.text,
    fontFamily: font.titleMedium,
    fontWeight: '400' as const,
    /** Glyph size as a fraction of pill height. Reference cap height is ~0.26. */
    sizeRatio: 0.38,
    lineHeightRatio: 1.05,
    /** Space between the circle and the label, as a fraction of pill height. */
    gapRatio: 0.28,
    trackingRatio: 0.018,
    /** Keeps the group out of the rounded caps. Fraction of pill height. */
    sideInsetRatio: 0.62,
    maxFontScale: 1.2,
    minFontScale: 0.75,
    shadowColor: withAlpha(colors.figure, 0.45),
    shadowRadiusRatio: 0.14,
    nudgeRatio: 0,
  },
  layout: {
    width: '100%' as const,
    align: 'center' as const,
  },
  motion: {
    pressScale: 0.985,
    pressOpacity: 0.92,
    pressInMs: 90,
    pressOutMs: 160,
    /** Ignores a second tap this long after a short action, so navigation cannot stack. */
    reentryMs: 420,
  },
  state: {
    disabledOpacity: 0.46,
  },
  focus: {
    glowBoost: 1.3,
  },
  hitSlop: { top: 6, right: 4, bottom: 6, left: 4 },
} as const;

export type PillColors = { readonly [K in keyof typeof continueButton.color]: string };

export interface PillHotspotStop {
  readonly offset: string;
  readonly color: string;
  readonly opacity: number;
}

/** Pill height of the palette pill: the size of a large primary button. */
export const palettePillHeight = { default: 46, large: 54 } as const;

/**
 * Inside of the palette pill. `night`: the page's dark shades. `tint`: dark shades steeped in the
 * accent. `solid`: the accent itself, lit from above, with dark ink.
 */
export type PillFill = 'night' | 'tint' | 'solid';

/**
 * Same roles as `continueButton.color`, painted from the active theme. `accent` lights the rim,
 * halo, and edges; `fill` sets the inside.
 */
export function palettePillColors(
  palette: Palette,
  theme: ThemeColors,
  accent: string,
  fill: PillFill = 'night',
): {
  color: PillColors;
  hotspot: readonly PillHotspotStop[];
  labelShadow: string;
  ink: string;
} {
  const pale = mixHex(accent, '#FFFFFF', 0.55);
  const core =
    fill === 'solid'
      ? { coreTop: mixHex(accent, '#FFFFFF', 0.35), core: accent, coreBottom: mixHex(accent, '#000000', 0.25) }
      : fill === 'tint'
        ? {
            coreTop: mixHex(palette.night, accent, 0.5),
            core: mixHex(palette.bg, accent, 0.32),
            coreBottom: mixHex(palette.nightRaised, accent, 0.18),
          }
        : { coreTop: palette.night, core: palette.bg, coreBottom: palette.nightRaised };
  const solid = fill === 'solid';
  return {
    ink: solid ? palette.bg : theme.text,
    color: {
      ...core,
      rim: solid ? '#FFFFFF' : accent,
      band: solid ? mixHex(accent, '#000000', 0.45) : palette.abyss,
      outline: pale,
      bloom: mixHex(accent, '#FFFFFF', 0.3),
      glow: accent,
      facet: mixHex(accent, '#FFFFFF', 0.6),
      hotspotCore: theme.text,
      hotspotMid: pale,
      hotspotEdge: accent,
    },
    hotspot: [
      { offset: '0', color: theme.text, opacity: 1 },
      { offset: '0.22', color: pale, opacity: 0.95 },
      { offset: '0.5', color: accent, opacity: 0.5 },
      { offset: '1', color: accent, opacity: 0 },
    ],
    labelShadow: solid ? withAlpha('#FFFFFF', 0.45) : withAlpha(accent, 0.55),
  };
}

export interface ContinueButtonLayout {
  outerWidth: number;
  outerHeight: number;
  pillWidth: number;
  pillHeight: number;
  glow: number;
  iconSize: number;
  gap: number;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  outlineWidth: number;
  bandWidth: number;
  labelNudge: number;
  textShadowRadius: number;
}

/** Width/height of the layout box, including the halo padding around the 5:1 pill. */
export function continueButtonOuterAspect(): number {
  const { aspect, glowSpread } = continueButton.shape;
  return (aspect + 2 * glowSpread) / (1 + 2 * glowSpread);
}

/** Sizes the pill, halo, icon, and label from the measured outer width. */
export function layoutContinueButton(outerWidth: number): ContinueButtonLayout {
  const { aspect, glowSpread, outlineRatio, bandRatio } = continueButton.shape;
  const pillWidth = outerWidth / (1 + (2 * glowSpread) / aspect);
  const pillHeight = pillWidth / aspect;
  const glow = pillHeight * glowSpread;
  const fontSize = pillHeight * continueButton.label.sizeRatio;
  return {
    outerWidth,
    outerHeight: pillHeight + glow * 2,
    pillWidth,
    pillHeight,
    glow,
    iconSize: pillHeight * continueButton.icon.diameterRatio,
    gap: pillHeight * continueButton.label.gapRatio,
    fontSize,
    lineHeight: fontSize * continueButton.label.lineHeightRatio,
    letterSpacing: fontSize * continueButton.label.trackingRatio,
    outlineWidth: pillHeight * outlineRatio,
    bandWidth: pillHeight * bandRatio,
    labelNudge: pillHeight * continueButton.label.nudgeRatio,
    textShadowRadius: fontSize * continueButton.label.shadowRadiusRatio,
  };
}

/** Same proportions as `layoutContinueButton`, but from a fixed pill height instead of the 5:1 aspect. */
export function layoutPillByHeight(outerWidth: number, pillHeight: number): ContinueButtonLayout {
  const { glowSpread, outlineRatio, bandRatio } = continueButton.shape;
  const glow = pillHeight * glowSpread;
  const fontSize = pillHeight * continueButton.label.sizeRatio;
  return {
    outerWidth,
    outerHeight: pillHeight + glow * 2,
    pillWidth: outerWidth - glow * 2,
    pillHeight,
    glow,
    iconSize: 0,
    gap: 0,
    fontSize,
    lineHeight: fontSize * continueButton.label.lineHeightRatio,
    letterSpacing: fontSize * continueButton.label.trackingRatio,
    outlineWidth: pillHeight * outlineRatio,
    bandWidth: pillHeight * bandRatio,
    labelNudge: pillHeight * continueButton.label.nudgeRatio,
    textShadowRadius: fontSize * continueButton.label.shadowRadiusRatio,
  };
}

export interface RimStroke {
  inset: number;
  width: number;
  opacity: number;
}

/** Concentric inner strokes: brightest at the outline, fading toward the center of the pill. */
export function continueButtonRimStrokes(layout: ContinueButtonLayout): RimStroke[] {
  const { depthRatio, edgeOpacity, steps, falloff } = continueButton.rim;
  const depth = layout.pillHeight * depthRatio;
  const width = depth / steps;
  return Array.from({ length: steps }, (_, index) => ({
    inset: width * (index + 0.5),
    width,
    opacity: edgeOpacity * Math.pow(1 - index / steps, falloff),
  }));
}

export function continueButtonFrameStyle(): ViewStyle {
  return {
    width: continueButton.layout.width,
    alignSelf: continueButton.layout.align,
    aspectRatio: continueButtonOuterAspect(),
  };
}

export function continueButtonStyles(layout: ContinueButtonLayout, focused: boolean): {
  fill: ViewStyle;
  shadow: ViewStyle;
  row: ViewStyle;
  label: TextStyle;
} {
  return {
    fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    shadow: {
      position: 'absolute',
      left: layout.glow,
      top: layout.glow,
      width: layout.pillWidth,
      height: layout.pillHeight,
      borderRadius: layout.pillHeight / 2,
      backgroundColor: continueButton.color.core,
      boxShadow: focused ? continueButton.glow.shadowFocused : continueButton.glow.shadow,
    },
    row: {
      width: layout.pillWidth,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: layout.gap,
      paddingHorizontal: layout.pillHeight * continueButton.label.sideInsetRatio,
    },
    label: {
      flexShrink: 1,
      color: continueButton.label.color,
      fontFamily: continueButton.label.fontFamily,
      fontWeight: continueButton.label.fontWeight,
      fontSize: layout.fontSize,
      lineHeight: layout.lineHeight,
      letterSpacing: layout.letterSpacing,
      includeFontPadding: false,
      textAlignVertical: 'center',
      textShadowColor: continueButton.label.shadowColor,
      textShadowOffset: { width: 0, height: 0 },
      textShadowRadius: layout.textShadowRadius,
      transform: [{ translateY: layout.labelNudge }],
    },
  };
}
