import { StyleSheet } from 'react-native';

import { mixHex, withAlpha } from './color';
import { blend, parseHex, type Rgb } from './contrast';
import { font } from './fonts';
import { DEFAULT_THEME_ID, PALETTES, type Palette } from './palettes';

/** Visual tokens for one palette (ARCHITECTURE.md §10.1). Not product rules. */
export function buildColors(palette: Palette) {
  return {
  bg: palette.bg,
  night: palette.night,
  nightRaised: palette.nightRaised,
  selected: palette.selected,
  abyss: palette.abyss,
  /** Outline of a card over the landscape (the mockups: thin, softly glowing). */
  border: palette.border,
  borderStrong: palette.primaryBright,
  /** Inner cell inside a card: barely lighter than the card, hairline outline. */
  cell: withAlpha(palette.selected, 0.42),
  cellBorder: withAlpha(palette.border, 0.7),
  divider: withAlpha(palette.textMuted, 0.12),
  /** Big figures (KPIs, scores). */
  figure: palette.figure,
  /** Bars of a chart: the primary, a brighter one for today. */
  bar: palette.primary,
  barBright: palette.primaryBright,
  /** Empty part of a progress bar. */
  track: withAlpha(palette.selected, 0.95),
  action: palette.primary,
  actionBright: palette.primaryBright,
  actionPressed: palette.primaryPressed,
  actionMuted: withAlpha(palette.primary, 0.16),
  text: palette.text,
  textMuted: palette.textMuted,
  textFaint: palette.textFaint,
  crystal: palette.crystal,
  detail: palette.detail,
  /** Highlighted controls (main filter buttons, avatar ring, active tab). */
  secondary: palette.secondary,
  score: { low: '#D9895E', mid: palette.detail, good: '#8BDB9A', full: '#2FB86A', neutral: '#7B8AA8' },
  /** Day ring: none of the daily goal is red, half is amber, all of it is green. */
  productivity: { low: '#E23B4A', mid: '#E6B325', high: '#2FB86A' },
  /** Journal mood and energy steps, worst to best (5 steps). */
  journalScale: ['#E23B4A', '#F28C5B', '#E6B325', '#8BDB9A', '#2FB86A'] as const,
  /** Journal main themes: one hue each, primary and detail follow the active palette. */
  journalTheme: {
    progress: palette.primaryBright,
    gratitude: palette.detail,
    challenge: '#F28C5B',
    learning: '#7C6CFF',
    wellbeing: '#4FD1A1',
    relationships: '#E57AA8',
  },
  /** Performance vs the previous equivalent period (sparklines, trend figures). */
  trend: { improving: '#36D9A0', declining: '#FF6475', stable: palette.primaryBright },
  /** Destructive actions; a palette overrides it when its accent is already red. */
  danger: palette.danger ?? '#FF7A7A',
  warning: palette.detail,
  category: [
    palette.primaryBright,
    '#7C6CFF',
    '#38C6D9',
    palette.detail,
    '#E57AA8',
    '#8BDB9A',
    '#F28C5B',
    palette.textMuted,
  ],
};
}

export type ThemeColors = ReturnType<typeof buildColors>;

/** Theme-aware portal shell gradients (use with `useTheme().colors`). */
export function buildPortalShell(c: ThemeColors) {
  return {
    base: [c.bg, c.bg, c.night, c.abyss] as const,
    baseLocations: [0, 0.34, 0.72, 1] as const,
    sheen: [
      withAlpha(c.action, 0),
      withAlpha(c.action, 0.05),
      withAlpha(c.action, 0.02),
      withAlpha(c.action, 0),
    ] as const,
    sheenLocations: [0.32, 0.52, 0.78, 1] as const,
  };
}

/** Alpha mask for the bleed band above dock content (landscape → opaque portal). */
export function buildHomeDockBleedMask() {
  const { fade } = homeStage;
  const alphas = [fade.alpha0, fade.alpha18, fade.alpha38, fade.alpha55, fade.alpha100];
  return {
    colors: [
      withAlpha('#000000', alphas[0] ?? 0),
      withAlpha('#000000', alphas[1] ?? 0),
      withAlpha('#000000', alphas[2] ?? 0),
      withAlpha('#000000', alphas[3] ?? 0),
      withAlpha('#000000', alphas[4] ?? 0),
    ] as const,
    locations: fade.locations,
  };
}

/** Theme-aware top wash on Home: readable header/hello/radar, clear by mid-screen. */
export function buildHomeTopFade(c: ThemeColors) {
  const t = homeStage.topFade;
  return {
    height: t.height,
    locations: t.locations,
    colors: [
      withAlpha(c.bg, t.peak),
      withAlpha(c.bg, t.mid),
      withAlpha(c.bg, t.low),
      withAlpha(c.bg, t.tail),
      withAlpha(c.bg, 0),
    ] as const,
  };
}

/** Theme-aware header art fade into the shell (use with `useTheme().colors`). */
export function buildPageHeaderBackdrop(c: ThemeColors) {
  return {
    height: 156,
    fade: [withAlpha(c.bg, 0.12), withAlpha(c.bg, 0.42), withAlpha(c.bg, 0.82), c.bg] as const,
    fadeLocations: [0, 0.42, 0.78, 1] as const,
    sideWash: [withAlpha(c.bg, 0.28), withAlpha(c.bg, 0.06), withAlpha(c.bg, 0)] as const,
  };
}

/**
 * Top-to-bottom wash behind the global profile strip (`AppHeader`). No opaque top (the strip's
 * chips carry their own plates): the same light veil as Home, fading out just under the strip.
 */
export function buildProfileStripBackdrop(c: ThemeColors) {
  return {
    colors: [withAlpha(c.bg, 0.7), withAlpha(c.bg, 0.6), withAlpha(c.bg, 0.35), withAlpha(c.bg, 0)] as const,
    locations: [0, 0.6, 0.85, 1] as const,
  };
}

/** Home variant: the same veil, kept on down behind the greeting and score, then clear. */
export function buildHomeStripBackdrop(c: ThemeColors) {
  return {
    colors: [
      withAlpha(c.bg, 0.7),
      withAlpha(c.bg, 0.6),
      withAlpha(c.bg, 0.52),
      withAlpha(c.bg, 0.4),
      withAlpha(c.bg, 0),
    ] as const,
    locations: [0, 0.3, 0.5, 0.75, 1] as const,
  };
}

/** Default palette. Live screens should read `useTheme().colors` so the active theme applies. */
const palette = PALETTES[DEFAULT_THEME_ID];
export const colors = buildColors(palette);

/** Panel fill over the landscape: translucent enough to let the scenery through, dark enough to read. */
export const panelAlpha = { home: 0.84, profile: 0.84, quests: 0.88, solid: 0.9 } as const;

/** Soft halo around cards, as on the mockups. */
export const glow = `0 0 14px ${withAlpha(palette.primaryBright, 0.28)}`;
/** Stronger halo of a selected element (today, active segment, primary button). */
export const glowStrong = `0 0 12px ${withAlpha(palette.primaryBright, 0.45)}`;
/** Halo of a control painted with `colors.secondary`. */
export const glowSecondary = `0 0 12px ${withAlpha(colors.secondary, 0.7)}`;

/** Fill of bars and primary buttons, left/top to right/bottom. */
export const gradient = {
  bar: [palette.primary, palette.primaryBright],
  button: [palette.primary, palette.primaryPressed],
} as const;

export function panel(alpha: number): string {
  return withAlpha(palette.nightRaised, alpha);
}

/** Panel fill for the active theme (modals, pause menu). */
export function panelFromTheme(theme: ThemeColors, alpha: number): string {
  return withAlpha(theme.nightRaised, alpha);
}

/** Veil darkening the shared landscape, per screen. */
export const veil = { home: 0.35, profile: 0.35, quests: 0.45, training: 0.45, stats: 0.35, focus: 0.4, fallback: 0.45 } as const;

/**
 * Full-screen landscape on Home and the onboarding launcher; other routes get a header art band
 * (`pageHeaderBackdrop`) over `colors.bg`.
 */
export function usesLandscapeBackground(pathname: string): boolean {
  return pathname === '/' || pathname === '' || pathname === '/onboarding';
}

/** Skill tree keeps the star field on the whole page, with no header wallpaper. */
export function hidesPageHeaderArt(pathname: string): boolean {
  return pathname.startsWith('/mon-pourquoi/objective');
}

/** Pomodoro / focus screen and the session summary paint the session backdrop (not the home landscape). */
export function usesPomodoroBackground(pathname: string): boolean {
  return pathname.startsWith('/focus') || /^\/session\/[^/]+\/summary$/.test(pathname);
}

/** Extra darkening over the pomodoro background while the session is paused. */
export const focusPauseVeil = 0.42;

export function veilForPath(pathname: string): number {
  if (pathname === '/' || pathname === '') return veil.home;
  if (pathname.startsWith('/profile')) return veil.profile;
  if (pathname.startsWith('/training') || pathname.startsWith('/quests') || pathname.startsWith('/mon-pourquoi') || pathname.startsWith('/journal') || pathname.startsWith('/competence')) {
    return veil.training;
  }
  if (pathname.startsWith('/stats') || pathname.startsWith('/leaderboard')) return veil.stats;
  if (pathname.startsWith('/focus')) return veil.focus;
  return veil.fallback;
}

export const radius = { sm: 4, md: 10, lg: 16 } as const;
export const border = { hairline: StyleSheet.hairlineWidth, thin: 1 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const touch = { min: 44 } as const;

/** Upper bound for font scaling inside the compact header, so it stays ~80–95 pt tall. */
export const headerMaxFontScale = 1.3;

export const type = {
  title: { fontSize: 26, lineHeight: 32, fontWeight: '600', fontFamily: font.title },
  h2: { fontSize: 14, lineHeight: 18, fontWeight: '600', fontFamily: font.bodyMedium },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400', fontFamily: font.body },
  label: { fontSize: 13, lineHeight: 17, fontWeight: '500', fontFamily: font.bodyMedium },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', fontFamily: font.body },
} as const;

/** Holographic home HUD. Visual only — product numbers stay in `config/product.ts`. */
export const rpg = {
  navy: colors.night,
  navyDeep: colors.bg,
  navySheen: colors.selected,
  electric: '#23B8FF',
  electricHot: '#7ADFFF',
  cyanLine: '#8CEAFF',
  detail: colors.detail,
  luminous: colors.text,
  ice: '#42CFFF',
  iceLight: '#A0E9FF',
  violet: '#C88BF2',
  violetLight: '#E1B6FF',
  alert: '#E23B4A',
} as const;

/** Dark portal shell under every screen that is not Home or a running session. Visual only. */
export const portalShell = {
  /** Solid night under the header, then a quiet lift and a deeper night toward the footer. */
  base: [colors.bg, colors.bg, colors.night, colors.abyss] as const,
  baseLocations: [0, 0.34, 0.72, 1] as const,
  /** Cyan only below the header seam, so the image fade stays clean. */
  sheen: [withAlpha(colors.action, 0), withAlpha(colors.action, 0.05), withAlpha(colors.action, 0.02), withAlpha(colors.action, 0)] as const,
  sheenLocations: [0.32, 0.52, 0.78, 1] as const,
} as const;

/** Art band behind the profile strip and page title, fading down into the solid top of the shell. */
export const pageHeaderBackdrop = {
  height: 156,
  fade: [withAlpha(colors.bg, 0.12), withAlpha(colors.bg, 0.42), withAlpha(colors.bg, 0.82), colors.bg] as const,
  fadeLocations: [0, 0.42, 0.78, 1] as const,
  /** Slightly darker on the left so the title stays readable; art shows on the right. */
  sideWash: [withAlpha(colors.bg, 0.28), withAlpha(colors.bg, 0.06), withAlpha(colors.bg, 0)] as const,
} as const;

/** Soft dark halo behind floating HUD blocks: no visible edge, just enough to read over the landscape. */
export const hudShade = {
  backgroundColor: withAlpha(colors.abyss, 0.5),
  borderRadius: 18,
  boxShadow: `0 0 22px 14px ${withAlpha(colors.abyss, 0.5)}`,
} as const;

/** Loaded faces: Cormorant titles, Source Sans UI, Cinzel RPG buttons. */
export const rpgFont = {
  display: font.title,
  hud: font.body,
  hudMedium: font.bodyMedium,
  button: font.button,
} as const;

/**
 * Quest list chrome (tabs, section titles). The card itself is `questCard`:
 * one geometry, two states (incomplete / complete).
 */
export const questUi = {
  color: {
    surface: withAlpha(colors.nightRaised, 0.9),
    surfaceMain: withAlpha(colors.selected, 0.92),
    surfaceTab: withAlpha(colors.night, 0.88),
    surfaceTabActive: withAlpha(colors.selected, 0.72),
    iconTile: withAlpha(colors.bg, 0.9),
    border: colors.border,
    borderMain: colors.border,
    borderActive: colors.borderStrong,
    separator: withAlpha(colors.border, 0.7),
    track: colors.track,
    fill: colors.action,
    fillHighlight: colors.actionBright,
    icon: colors.textMuted,
    iconActive: colors.text,
    text: colors.text,
    textSecondary: colors.textMuted,
    xp: colors.detail,
    done: colors.action,
  },
  size: {
    iconTile: 40,
    iconTileMain: 44,
    icon: 22,
    progressHeight: 3,
    check: 22,
    tabMinHeight: 38,
    rowMinHeight: 64,
    rowMainMinHeight: 72,
    emblem: 26,
  },
  radius: { tab: 4, row: 6, tile: 4 },
  font: { title: 25, tab: 14, section: 17, rowTitle: 15, rowMeta: 12, xp: 13 },
  /** Quests toolbar: kind segmented + category selector (one row). */
  filterRowHeight: 38,
  glow: `0 0 8px ${withAlpha(colors.action, 0.35)}`,
  glowMain: `0 0 10px ${withAlpha(colors.action, 0.18)}`,
  durationMs: 220,
} as const;

/**
 * Quest card geometry. Color comes from the quest (`questCardTone`), not from a fixed pair.
 * The right gutter is the space the reference used for XP; nothing is drawn there.
 * Not started: a quiet border. In progress: colored icon and bar.
 * Finished: a light colored glow and a filled check.
 */
export const questCard = {
  shared: {
    title: colors.text,
    titleFamily: font.titleMedium,
    counterFamily: font.titleMedium,
    counter: colors.textMuted,
    surface: [colors.nightRaised, colors.night, colors.nightRaised] as const,
    tileSurface: colors.night,
    track: colors.selected,
    listGap: 6,
    minHeight: 62,
    radius: 10,
    borderWidth: 1,
    padLeft: 8,
    padRight: 10,
    padY: 8,
    gap: 12,
    tile: 42,
    tileRadius: 8,
    tileBorderWidth: 1,
    icon: 22,
    titleSize: 15,
    titleLine: 18,
    titleWeight: '500' as const,
    titleToCounter: 2,
    counterSize: 12,
    counterLine: 15,
    counterWeight: '500' as const,
    counterToBar: 6,
    progressHeight: 4,
    progressRadius: 2,
    /** Empty-bar glint, as a share of the bar. */
    capRatio: 0.045,
    /** Space kept to the right of the title and bar, where the check sits. */
    rewardGutter: 8,
    check: 28,
    checkIcon: 16,
    checkRadius: 14,
    checkBorderWidth: 1,
    checkHitSlop: 10,
    checkIdleAlpha: 0.55,
    /** Quest glyph while the quest is still open. */
    iconOpen: colors.text,
    /** Share of the quest color mixed into the finished card background. */
    doneSurfaceMix: 0.08,
    doneCheckFill: 0.16,
    progressMs: 220,
    pressOpacity: 0.84,
    glowPad: 4,
    /** Glow card: corner light size and border-light motion. */
    flareRadius: 30,
    innerRadius: 56,
    /** How much bigger the corner light grows once the quest is finished. */
    flareDoneScale: 1.4,
    glowMs: 480,
    breathMs: 2000,
    driftMs: 3700,
    driftX: 14,
    driftY: 2,
    /** One lap of the light round the border, and the width of its beam. */
    orbitMs: 4200,
    orbitBeam: 46,
    /** Pulsar: one lap of the travelling light, its beat, and its size on the border and inside. */
    pulsarMs: 12000,
    /** Twin 2: faster lap, bigger lights and a brighter glow inside. */
    twin2Ms: 6500,
    twin2Scale: 1.6,
    twin2Inner: 0.6,
    pulsarBeatMs: 1100,
    /** Still pulsar on the corner: one beat, and [low, high] of its border light, inner light and size. */
    pulsarStillBeatMs: 2800,
    pulsarStillOpacity: [0.5, 1] as number[],
    pulsarStillInner: [0.3, 0.75] as number[],
    pulsarStillScale: [0.8, 1.3] as number[],
    /** Halo opacity across a pulsar beat when the halo follows it (banners). */
    pulsarHaloOpacity: [0.05, 1] as number[],
    /** Pulsar 2: [low, high] opacity of the colored border, beating with the pulsar. */
    pulsar2BorderOpacity: [0.15, 1] as number[],
    /** Pulsar 3: one slow beat on the left border. */
    pulsar3BeatMs: 4200,
    pulsarRadius: 64,
    pulsarInnerRadius: 44,
    /** Finished card with the pulsar: how lit the border stays between passes. */
    pulsarDoneBorder: 0.3,
    /** Scan: one sweep across the card and the band's width. Ignite: the single lap on completion. */
    scanMs: 3400,
    scanWidth: 80,
    igniteMs: 1400,
    /** Quest glyph motion: glow / float period, shine sweep and pause, float height, light blur. */
    iconGlowMs: 2200,
    iconShineMs: 1100,
    iconShineRestMs: 1600,
    iconFloat: 2,
    iconLightBlur: 6,
    /** How far inside the card edge the pulsar travels (on the border line). */
    pulsarInset: 1,
    /** How far the quest color is pulled toward white on the lit edge. */
    hotMix: 0.62,
    /** How much of the quest color remains on the far edge. */
    edgeMix: 0.4,
    washAlpha: 0.22,
    tileWashAlpha: 0.34,
    glowAlpha: 0.45,
    borderLocations: [0, 0.14, 0.45, 1] as const,
    washLocations: [0, 0.22, 1] as const,
    tileBorderLocations: [0, 0.35, 1] as const,
    diagonalStart: { x: 0, y: 0 },
    diagonalEnd: { x: 1, y: 1 },
    horizontalStart: { x: 0, y: 0.5 },
    horizontalEnd: { x: 1, y: 0.5 },
  },
} as const;

const WHITE: Rgb = { r: 255, g: 255, b: 255 };

function hexOf(rgb: Rgb): string {
  const channel = (value: number) => Math.round(value).toString(16).padStart(2, '0');
  return `#${channel(rgb.r)}${channel(rgb.g)}${channel(rgb.b)}`;
}

export type QuestPhase = 'idle' | 'active' | 'done';

/** Not started, partly logged, or finished. A zero total stays not started. */
export function questPhase(done: number, total: number): QuestPhase {
  if (total > 0 && done >= total) return 'done';
  if (done > 0) return 'active';
  return 'idle';
}

/** Check control. Only a finished quest fills it and lights a small glow. */
export function questCheckTone(color: string, phase: QuestPhase, paint: ThemeColors = colors) {
  if (phase === 'done') {
    return {
      icon: paint.bg,
      border: color,
      fill: color,
      glow: `0 0 6px ${withAlpha(color, questCard.shared.glowAlpha)}`,
    };
  }
  if (phase === 'active') {
    return { icon: color, border: withAlpha(color, 0.75), fill: 'transparent', glow: 'none' };
  }
  return { icon: paint.textFaint, border: paint.border, fill: 'transparent', glow: 'none' };
}

function tintedSurface(color: string, paint: ThemeColors, mix: number = questCard.shared.doneSurfaceMix): readonly [string, string, string] {
  const tint = parseHex(color);
  return [
    hexOf(blend(tint, mix, parseHex(paint.nightRaised))),
    hexOf(blend(tint, mix, parseHex(paint.night))),
    hexOf(blend(tint, mix, parseHex(paint.nightRaised))),
  ];
}

function accentCardSurface(accent: string, phase: QuestPhase, paint: ThemeColors): readonly [string, string, string] {
  const plain = [paint.nightRaised, paint.night, paint.nightRaised] as const;
  if (phase === 'idle') return plain;
  if (phase === 'active') return tintedSurface(accent, paint, 0.05);
  return tintedSurface(accent, paint);
}

/** How flat quest cards apply the quest category color vs the theme palette. */
export type QuestCardColorMode = 'full' | 'parts' | 'icon' | 'neutral';

const PLAIN_WASH = ['transparent', 'transparent', 'transparent'] as const;

function plainSurface(paint: ThemeColors): readonly [string, string, string] {
  return [paint.nightRaised, paint.night, paint.nightRaised];
}

/** Flat card shell: background wash and counter for each color mode. */
export function questCardFlatShell(
  questColor: string,
  phase: QuestPhase,
  mode: QuestCardColorMode,
  paint: ThemeColors = colors,
) {
  if (mode === 'neutral') {
    return {
      surface: plainSurface(paint),
      surfaceWash: PLAIN_WASH,
      counter: paint.textMuted,
    };
  }
  if (mode === 'parts' || mode === 'icon') {
    const tone = questCardAccentTone(phase, paint);
    return { surface: tone.surface, surfaceWash: tone.surfaceWash, counter: tone.counter };
  }
  const plain = plainSurface(paint);
  if (phase === 'idle') {
    return { surface: plain, surfaceWash: PLAIN_WASH, counter: paint.textMuted };
  }
  const mix = phase === 'active' ? 0.05 : questCard.shared.doneSurfaceMix;
  return {
    surface: tintedSurface(questColor, paint, mix),
    surfaceWash: [
      withAlpha(questColor, questCard.shared.washAlpha * 0.85),
      withAlpha(questColor, 0),
      withAlpha(questColor, 0),
    ] as const,
    counter: questColor,
  };
}

export function questCardIconUsesQuestColor(mode: QuestCardColorMode): boolean {
  return mode !== 'neutral';
}

export function questCardBarUsesQuestColor(mode: QuestCardColorMode): boolean {
  return mode === 'full' || mode === 'parts';
}

export function questCardCheckUsesQuestColor(mode: QuestCardColorMode): boolean {
  return mode === 'full' || mode === 'parts';
}

/** Card chrome for one quest phase. An open quest keeps only the left of the finished neon border. */
export function questCardTone(color: string, phase: QuestPhase, paint: ThemeColors = colors) {
  const base = parseHex(color);
  const hot = hexOf(blend(WHITE, questCard.shared.hotMix, base));
  const edge = hexOf(blend(base, questCard.shared.edgeMix, parseHex(paint.night)));
  const plain = [paint.nightRaised, paint.night, paint.nightRaised] as const;
  if (phase === 'idle') {
    return {
      border: [hot, color, paint.border, paint.border] as const,
      borderLocations: [0, 0.08, 0.2, 1] as const,
      surface: plain,
      wash: ['transparent', 'transparent', 'transparent'] as const,
      glow: `-4px 0 10px ${withAlpha(color, 0.4)}`,
      tileBorder: [hot, color, paint.border] as const,
      tileWash: ['transparent', 'transparent'] as const,
      icon: paint.text,
      fill: paint.border,
      complete: false,
      title: paint.text,
      counter: paint.textMuted,
      track: paint.selected,
    };
  }
  if (phase === 'active') {
    return {
      border: [hot, color, paint.border, paint.border] as const,
      borderLocations: [0, 0.1, 0.28, 1] as const,
      surface: plain,
      wash: ['transparent', 'transparent', 'transparent'] as const,
      glow: 'none',
      tileBorder: [withAlpha(color, 0.9), color, paint.border] as const,
      tileWash: [withAlpha(color, questCard.shared.tileWashAlpha), withAlpha(color, 0)] as const,
      icon: color,
      fill: color,
      complete: false,
      title: paint.text,
      counter: color,
      track: paint.selected,
    };
  }
  return {
    border: [hot, color, withAlpha(color, 0.45), edge] as const,
    borderLocations: questCard.shared.borderLocations,
    surface: tintedSurface(color, paint),
    wash: [withAlpha(color, questCard.shared.washAlpha), withAlpha(color, 0), withAlpha(color, 0)] as const,
    glow: `0 0 8px ${withAlpha(color, 0.35)}`,
    tileBorder: [hot, color, paint.night] as const,
    tileWash: [withAlpha(color, questCard.shared.tileWashAlpha), withAlpha(color, 0)] as const,
    icon: color,
    fill: color,
    complete: true,
    title: paint.text,
    counter: color,
    track: paint.selected,
  };
}

/**
 * Glow card: an open quest lights only the top-left corner; a finished one spreads the
 * light over the whole border, tints the surface, and haloes the card.
 */
/** `tinted` mixes more of the quest color into the card background, open or finished. */
export function questCardGlowTone(color: string, paint: ThemeColors = colors, tinted = false) {
  const base = parseHex(color);
  const hot = hexOf(blend(WHITE, questCard.shared.hotMix, base));
  return {
    hot,
    /** Light source on the top-left corner: white-hot core fading into the quest color. */
    flare: [
      { offset: 0, color: hot, opacity: 1 },
      { offset: 0.16, color: hot, opacity: 0.92 },
      { offset: 0.45, color, opacity: 0.55 },
      { offset: 1, color, opacity: 0 },
    ],
    /**
     * Pulsar on the border: a colored core, the white pushed out to a faint rim so the head
     * never flares white. Wide, so a long stretch of border lights up.
     */
    pulsar: [
      { offset: 0, color, opacity: 0.95 },
      { offset: 0.4, color, opacity: 0.7 },
      { offset: 0.7, color: hot, opacity: 0.22 },
      { offset: 1, color, opacity: 0 },
    ],
    /** Pulsar light inside the card: quest color only, no white. */
    pulsarInner: [
      { offset: 0, color, opacity: 0.27 },
      { offset: 0.5, color, opacity: 0.1 },
      { offset: 1, color, opacity: 0 },
    ],
    /** The same light falling on the card and its icon tile. */
    inner: [
      { offset: 0, color: hot, opacity: 0.45 },
      { offset: 0.3, color, opacity: 0.18 },
      { offset: 1, color, opacity: 0 },
    ],
    idle: {
      border: [hot, hot, color, paint.border, paint.border] as const,
      borderLocations: [0, 0.05, 0.16, 0.4, 1] as const,
      /** Left-side variant: the light stays on the left edge and fades out shortly along top and bottom. */
      leftBorder: [hot, color, paint.border, paint.border] as const,
      leftBorderLocations: [0, 0.03, 0.12, 1] as const,
    },
    done: {
      border: [hot, color, color, hot] as const,
      borderLocations: [0, 0.25, 0.75, 1] as const,
      surface: tintedSurface(color, paint, tinted ? 0.18 : 0.04),
      wash: [withAlpha(color, 0.12), withAlpha(color, 0), withAlpha(color, 0.06)] as const,
      washLocations: [0, 0.5, 1] as const,
      halo: `0 0 11px 1px ${withAlpha(color, 0.7)}`,
    },
    /** Light travelling round the border: faded tail, colored body, white-hot head (leading edge last). */
    orbit: ['transparent', withAlpha(color, 0.65), hot] as const,
    orbitLocations: [0, 0.6, 1] as const,
    /** Whole border lit for the `beat` effect; its opacity follows the beat. */
    beatBorder: [hot, color, color, hot] as const,
    /** Band of light for the `scan` effect, brightest in its middle. */
    scan: ['transparent', withAlpha(color, 0.8), color, withAlpha(color, 0.8), 'transparent'] as const,
    surface: tinted ? tintedSurface(color, paint, 0.1) : ([paint.nightRaised, paint.night, paint.nightRaised] as const),
  };
}

/**
 * Flat quest cards. Surface, bar, and counter use one palette accent (`action`).
 * Icon tile border / glow use `questAccentIconTile` with the quest color.
 */
export function questCardAccentTone(phase: QuestPhase, paint: ThemeColors = colors) {
  const accent = paint.action;
  const surface = accentCardSurface(accent, phase, paint);
  const surfaceWash =
    phase === 'idle'
      ? (['transparent', 'transparent', 'transparent'] as const)
      : ([withAlpha(accent, questCard.shared.washAlpha * 0.85), withAlpha(accent, 0), withAlpha(accent, 0)] as const);
  if (phase === 'idle') {
    return {
      surface,
      surfaceWash,
      fill: paint.border,
      barGlow: 'none',
      counter: paint.textMuted,
      track: paint.selected,
    };
  }
  if (phase === 'active') {
    return {
      surface,
      surfaceWash,
      fill: accent,
      barGlow: `0 0 6px ${withAlpha(accent, 0.55)}`,
      counter: accent,
      track: paint.selected,
    };
  }
  return {
    surface,
    surfaceWash,
    fill: accent,
    barGlow: `0 0 6px ${withAlpha(accent, 0.4)}`,
    counter: accent,
    track: paint.selected,
  };
}

/** Icon tile border, wash, and glow using the theme action (same on every quest). */
export function questShellIconTile(phase: QuestPhase, paint: ThemeColors = colors) {
  const accent = paint.action;
  const base = parseHex(accent);
  const hot = hexOf(blend(WHITE, questCard.shared.hotMix, base));
  const plainTile = [paint.border, paint.border, paint.border] as const;
  if (phase === 'idle') {
    return {
      tileBorder: plainTile,
      tileWash: ['transparent', 'transparent'] as const,
      tileGlow: 'none',
      glyph: paint.text,
    };
  }
  if (phase === 'active') {
    return {
      tileBorder: [withAlpha(accent, 0.9), accent, paint.border] as const,
      tileWash: [withAlpha(accent, questCard.shared.tileWashAlpha), withAlpha(accent, 0)] as const,
      tileGlow: `0 0 8px ${withAlpha(accent, questCard.shared.glowAlpha)}`,
      glyph: accent,
    };
  }
  return {
    tileBorder: [hot, accent, paint.border] as const,
    tileWash: [withAlpha(accent, questCard.shared.tileWashAlpha), withAlpha(accent, 0)] as const,
    tileGlow: `0 0 8px ${withAlpha(accent, questCard.shared.glowAlpha)}`,
    glyph: accent,
  };
}

/** Icon tile border, wash, and glow for flat quest cards (quest category color). */
export function questAccentIconTile(color: string, phase: QuestPhase, paint: ThemeColors = colors) {
  const plainTile = [paint.border, paint.border, paint.border] as const;
  if (phase === 'idle') {
    return {
      tileBorder: plainTile,
      tileWash: ['transparent', 'transparent'] as const,
      tileGlow: 'none',
    };
  }
  const card = questCardTone(color, phase, paint);
  return {
    tileBorder: card.tileBorder,
    tileWash: card.tileWash,
    tileGlow: `0 0 8px ${withAlpha(color, questCard.shared.glowAlpha)}`,
  };
}

/** Training launcher: cinematic full-width banners. Visual only. */
export const trainingUi = {
  color: {
    primaryBlue: colors.selected,
    brightBlue: colors.borderStrong,
    border: colors.border,
    featuredBorder: colors.borderStrong,
    white: colors.text,
    secondaryText: colors.textMuted,
    icon: colors.text,
    surface: colors.nightRaised,
  },
  /** Translucent navy tint on the left (art still shows through), clear from the middle on. */
  gradient: {
    base: [
      withAlpha(colors.bg, 0.82),
      withAlpha(colors.bg, 0.62),
      withAlpha(colors.bg, 0.3),
      withAlpha(colors.bg, 0.08),
      withAlpha(colors.bg, 0),
    ] as const,
    featured: [
      withAlpha(colors.night, 0.8),
      withAlpha(colors.night, 0.58),
      withAlpha(colors.night, 0.28),
      withAlpha(colors.night, 0.06),
      withAlpha(colors.night, 0),
    ] as const,
  },
  gradientLocation: {
    base: [0, 0.18, 0.42, 0.68, 0.88] as const,
    featured: [0, 0.18, 0.42, 0.68, 0.88] as const,
  },
  /** Left band behind title + subtitle on training cards. */
  copyVeil: {
    width: '82%' as const,
    locations: [0, 0.48, 0.78, 1] as const,
  },
  /** Light bottom shade so the card edge reads against the art. */
  bottomShade: [withAlpha(colors.bg, 0), withAlpha(colors.bg, 0.35)] as const,
  /** Soft outer halo; stronger on the featured card. */
  glow: {
    base: `0 0 10px ${withAlpha(colors.actionBright, 0.18)}`,
    featured: `0 0 14px ${withAlpha(colors.actionBright, 0.35)}`,
  },
  size: {
    title: 38,
    titleLine: 44,
    bannerHeight: 92,
    bannerHeightMin: 84,
    bannerHeightMax: 110,
    bannerRadius: 10,
    icon: 42,
    chevron: 22,
    bannerTitle: 22,
    bannerTitleLine: 27,
    bannerSubtitle: 14,
    bannerSubtitleLine: 18,
    border: 1,
    featuredBorder: 1,
    refWidth: 390,
  },
  space: {
    screenX: 10,
    screenTop: 14,
    titleGap: 8,
    sectionBottom: 16,
    bannerGap: 7,
    iconGap: 14,
    textGap: 2,
    bannerPadLeft: 18,
    bannerPadRight: 12,
  },
  motion: {
    pressOpacity: 0.88,
    pressScale: 0.985,
  },
} as const;

/** Banner height tracks screen width, without collapsing the row on a small phone. */
export function trainingBannerHeight(screenWidth: number): number {
  const scaled = Math.round((screenWidth / trainingUi.size.refWidth) * trainingUi.size.bannerHeight);
  return Math.min(trainingUi.size.bannerHeightMax, Math.max(trainingUi.size.bannerHeightMin, scaled));
}

/** Component playground: on wide screens samples keep a phone-card width and wrap into columns. */
export const playgroundUi = {
  /** Window width from which samples go into columns. */
  wideMin: 760,
  tileWidth: 340,
  gap: 12,
  columnGap: 20,
  /** Menu and intro stay readable instead of spanning a desktop window. */
  menuMaxWidth: 820,
  /** Left column holding the tabs and every filter on a wide screen. */
  sidebarWidth: 320,

} as const;

/** Competence card mode: wallpaper tile, title and step count on a dark band along the bottom. */
export const skillCardUi = {
  height: 136,
  /** Training-menu height, and a taller poster. */
  heightCompact: 92,
  heightTall: 172,
  padX: 14,
  padBottom: 10,
  /** Extra room above and below the copy on a strip. */
  bottomRoom: 4,
  /** White alpha behind a see-through banner icon (frosted glass over the art). */
  iconGlass: 0.12,
  /** Share of the card the bottom (or top) shade covers, fading in from the art. */
  shadeHeight: '62%',
  /** Taller shade when the copy has more than a caption and a title. */
  shadeHeightQuest: '82%',
  /** Share of the width the left shade covers (the Training menu look). */
  shadeWidth: '78%',
  /** Opacity of the even dim with the `full` shade. */
  fullDim: 0.5,
  shadeLocations: [0, 0.5, 1] as const,
  titleSize: 18,
  titleLine: 22,
  domainSize: 12,
  domainLine: 15,
  counterSize: 15,
  /** Solid strip variants: strip height, its top line, and how far the angled cuts lean. */
  stripHeight: 50,
  stripLine: 1.5,
  tabWidth: 92,
  slant: 14,
  progressLine: 3,
  /** Lit border of the banner frame, thicker than on a quest card so the travelling light reads. */
  glowBorder: 2,
  /** Size of the travel and twin lights on the banner frame (1 = quest card). */
  glowSpotScale: 1,
  /** Icon tile in the quest layout, a little smaller than on a quest card. */
  questTile: 40,
  /** Glyph inside the diamond mark, and alone with the `glyph` icon style. */
  diamondGlyph: 20,
  plainGlyph: 28,
  chevron: 22,
} as const;

/**
 * Shape of what sits under the copy of a banner:
 * `fade` — a shade fading into the art.
 * `strip` — a solid strip with a line on the art side, over a light shade.
 * `tab` — the strip cut at an angle, the counter on a darker tab at the right.
 * `edge` — the fade, with the progress drawn as a line along the bottom edge.
 */
export type SkillCardBand = 'fade' | 'strip' | 'tab' | 'edge';

export const SKILL_CARD_BANDS: readonly SkillCardBand[] = ['fade', 'strip', 'tab', 'edge'];

/**
 * Color of that band: `theme` (night, no quest color), `tint` (night tinted with the quest color)
 * or `color` (the quest color itself, darkened just enough for white copy).
 */
export type SkillCardTone = 'theme' | 'tint' | 'color';

export const SKILL_CARD_TONES: readonly SkillCardTone[] = ['theme', 'tint', 'color'];

/** Where the shade comes from: under the copy, from the left (Training menu), from the top, or an even dim. */
export type SkillCardShade = 'bottom' | 'left' | 'top' | 'full';

export const SKILL_CARD_SHADES: readonly SkillCardShade[] = ['bottom', 'left', 'top', 'full'];

/** Where the copy sits on the card. */
export type SkillCardTextPlace = 'bottom' | 'middle' | 'top';

export const SKILL_CARD_TEXT_PLACES: readonly SkillCardTextPlace[] = ['bottom', 'middle', 'top'];

/** Card height: Training menu row, competence card, poster. */
export type SkillCardHeight = 'compact' | 'regular' | 'tall';

export const SKILL_CARD_HEIGHTS: readonly SkillCardHeight[] = ['compact', 'regular', 'tall'];

export const skillCardHeight = (height: SkillCardHeight): number =>
  height === 'compact' ? skillCardUi.heightCompact : height === 'tall' ? skillCardUi.heightTall : skillCardUi.height;

/** Banner icon background: solid fill, or see-through over the art. */
export type BannerIconBg = 'solid' | 'glass';

export const BANNER_ICON_BGS: readonly BannerIconBg[] = ['solid', 'glass'];

/** Size of the banner icon mark. */
export type BannerIconSize = 'small' | 'medium' | 'large' | 'huge';

export const BANNER_ICON_SIZES: readonly BannerIconSize[] = ['small', 'medium', 'large', 'huge'];

export const BANNER_ICON_SCALE: Record<BannerIconSize, number> = { small: 0.8, medium: 1, large: 1.25, huge: 1.5 };

/** Card outline: the finished-quest glow, the training filigree in the skill color, both, or none. */
export type SkillCardFrame = 'glow' | 'filigree' | 'glowFiligree' | 'plain';

export const SKILL_CARD_FRAMES: readonly SkillCardFrame[] = ['glow', 'filigree', 'glowFiligree', 'plain'];

/** Icon mark on a banner: quest tile, round medallion, diamond outline, the glyph alone, or none. */
export type BannerIconStyle = 'none' | 'tile' | 'round' | 'diamond' | 'glyph';

export const BANNER_ICON_STYLES: readonly BannerIconStyle[] = ['none', 'tile', 'round', 'diamond', 'glyph'];

/** White glyph lit by the banner color, or a glyph in the color itself. */
export type BannerIconTone = 'white' | 'color';

/** Copy alone on the band, or with the quest card's icon tile and progress bar. */
export type SkillCardLayout = 'banner' | 'quest';

/** Band the competence screen uses; the banner lab shows the others. */
export const SKILL_CARD_DEFAULT_BAND: SkillCardBand = 'fade';
export const SKILL_CARD_DEFAULT_TONE: SkillCardTone = 'tint';

type Fade = readonly [string, string, string];

const fadeOf = (hex: string, mid: number, end: number): Fade =>
  [withAlpha(hex, 0), withAlpha(hex, mid), withAlpha(hex, end)] as const;

/** Paint for one band: the fade over the art, plus the strip, its top line and the counter tab when used. */
/** Paint for one band: shade over the art, plus the strip, its line, the counter tab and the progress edge. */
export function skillCardBandPaint(theme: ThemeColors, color: string, band: SkillCardBand, tone: SkillCardTone) {
  const base =
    tone === 'theme'
      ? theme.night
      : tone === 'color'
        ? mixHex(color, theme.night, 0.5)
        : mixHex(theme.night, color, 0.32);
  // Lines and the progress edge follow the quest color unless the band keeps to the theme.
  const accent = tone === 'theme' ? theme.secondary : color;
  const strip = band === 'strip' || band === 'tab';
  return {
    fade: strip ? fadeOf(theme.night, 0.25, 0.5) : fadeOf(base, 0.78, 0.95),
    dim: withAlpha(base, skillCardUi.fullDim),
    strip: strip ? withAlpha(base, band === 'tab' ? 0.72 : 0.94) : null,
    line: strip ? accent : null,
    tab: band === 'tab' ? withAlpha(mixHex(theme.night, base, 0.35), 0.85) : null,
    progress: band === 'edge' ? accent : null,
    /** The band is the quest color itself: copy in the plain text color, not the quest color. */
    onColor: tone === 'color',
  };
}

/** Training card outer glow from the active palette (`useTheme().colors`). */
export function trainingCardGlow(theme: ThemeColors, featured = false): string {
  return featured
    ? `0 0 14px ${withAlpha(theme.secondary, 0.26)}`
    : `0 0 10px ${withAlpha(theme.secondary, 0.14)}`;
}

/** Soft halo behind training banner icons and chevrons. */
export function trainingIconGlow(theme: ThemeColors): string {
  return withAlpha(theme.secondary, 0.28);
}

/** Filigree, frame, chevron — softened secondary. */
export function trainingOrnamentColor(theme: ThemeColors): string {
  return withAlpha(theme.secondary, 0.62);
}

/** Diamond icon glyph — slightly stronger than strokes but still muted. */
export function trainingIconColor(theme: ThemeColors): string {
  return withAlpha(theme.secondary, 0.78);
}

/** Left-to-right wash so title copy stays on palette surfaces, not fixed abyss tones. */
export function trainingCardWash(theme: ThemeColors) {
  return {
    colors: [
      withAlpha(theme.bg, 0.94),
      withAlpha(theme.bg, 0.88),
      withAlpha(theme.bg, 0.72),
      withAlpha(theme.bg, 0.38),
      withAlpha(theme.bg, 0),
    ] as const,
    locations: trainingUi.gradientLocation.base,
  };
}

/** Extra band behind the text column (theme background, fades late). */
export function trainingCardCopyVeil(theme: ThemeColors) {
  return [
    withAlpha(theme.bg, 0.92),
    withAlpha(theme.bg, 0.8),
    withAlpha(theme.bg, 0.45),
    withAlpha(theme.bg, 0),
  ] as const;
}

/** Profile strip card: dark translucent glass so the header art shows through. */
export const profileStripUi = {
  fillAlpha: 0.62,
  border: colors.border,
  divider: withAlpha(colors.border, 0.9),
  ring: colors.secondary,
  bar: colors.action,
  radius: 14,
  avatar: 48,
  barHeight: 4,
  /** Level XP meter under the display name. Same weight as a quest bar. */
  xpBarHeight: 4,
  xpBarMaxWidth: 100,
  resourceMinHeight: 32,
  resourcePaddingH: 1,
  resourceGap: 2,
  resourceRing: 28,
  /** Pulls the value toward the icon (transparent margins in header PNGs). */
  resourceIconTextInset: 7,
  /** Space between header metric chips in the plate. */
  resourceChipGap: 5,
  /** Shared glass behind the header metric chips. */
  resourcePlateRadius: 20,
  resourcePlateAlpha: 0.58,
  resourcePlatePaddingLeft: 2,
  resourcePlatePaddingRight: space.sm,
  /** Extra fade below the strip before the wash is fully clear. */
  backdropTail: 32,
  /**
   * On Home the wash keeps going past the greeting and the week score, so the text reads on bright
   * skies with one continuous fade instead of a second band under the strip.
   */
  homeBackdropTail: 168,
} as const;

/** RPG bezel around profile photos (gradient + gutter + inner rim). */
export const profileAvatarFrame = {
  gradient: 2.5,
  gutter: 2,
  innerRim: 1,
} as const;

export function profileAvatarOuterSize(avatar: number): number {
  const ring = profileAvatarFrame.gradient + profileAvatarFrame.gutter + profileAvatarFrame.innerRim;
  return avatar + 2 * ring;
}

/** Landscape home: profile strip and greeting share the same screen-edge inset. */
export const homeHud = {
  margin: space.md,
  stripPadding: space.sm + 2,
  /** Keeps the week summary line away from the home radar column. */
  weekLeadMaxWidth: 200,
} as const;

export function profileStripAvatarOuterSize(): number {
  return profileAvatarOuterSize(profileStripUi.avatar);
}

/** Shared feature screen header (training, quests, stats, focus setup, my why). */
export const featureHeaderUi = {
  color: {
    title: trainingUi.color.white,
    subtitle: trainingUi.color.secondaryText,
  },
  font: {
    title: 26,
    titleLine: 32,
    subtitle: trainingUi.size.bannerSubtitle,
    subtitleLine: trainingUi.size.bannerSubtitleLine,
  },
  size: {
    backIcon: 16,
    backHeight: 28,
  },
  space: {
    bottom: space.md,
    accentGap: space.xs,
  },
} as const;

/**
 * Home stage “Essentiel” (layout 2). Sizes, type, and opacities only.
 * Paint stays on the active palette (`useTheme().colors`).
 */
export const homeStage = {
  greeting: {
    size: 34,
    line: 40,
    weight: '500' as const,
    family: font.titleMedium,
  },
  why: {
    icon: 22,
    gap: 10,
    copyGap: 1,
    kickerSize: 12,
    kickerLine: 15,
    kickerWeight: '500' as const,
    kickerAlpha: 0.74,
    sloganSize: 21,
    sloganLine: 25,
    sloganWeight: '600' as const,
    family: font.title,
    marginBottom: 0,
  },
  button: {
    height: 52,
    radius: 26,
    /**
     * Extra inset inside the dock (`space.md` = 12) so the capsule sits 18 from the screen edge.
     */
    marginHorizontal: 6,
    marginBottom: 0,
    play: 14,
    playGap: 8,
    titleSize: 16,
    titleLine: 19,
    titleWeight: '600' as const,
    hintSize: 12,
    hintLine: 15,
    hintWeight: '500' as const,
    hintAlpha: 0.62,
  },
  stats: {
    icon: 18,
    gap: 8,
    labelSize: 11,
    labelLine: 13,
    labelWeight: '500' as const,
    valueSize: 16,
    valueLine: 19,
    valueWeight: '400' as const,
    dividerAlpha: 0.24,
    padY: 10,
  },
  dock: {
    paddingBottom: 4,
    stackGap: 12,
    /** Extra fade above "My why" so the wash eases in instead of starting on the label. */
    fadeRise: 180,
    /** Flow wash: same role as `fadeRise`, ending a touch lower above "My why". */
    fadeRiseFlow: 110,
    /**
     * Floor for the fade buffer above "My why" / the button block. The buffer is a flexible
     * spacer (`flexBasis: fadeRise`, `flexShrink: 1`) so a tall top section (UI 1/UI 3) squeezes
     * it down to this floor instead of pushing the page into a scroll.
     */
    fadeRiseMin: 16,
    /** Solid wash: keep grading a little past the focus button before full opacity. */
    solidOpaqueTail: 48,
    /** Wallpaper stays visible this far above the "My why" line; the wash ramps below that. */
    solidClearAboveWhy: 48,
    /** Flow wash: clear until this far above "My why", so the scenery and video stay bright. */
    flowClearAboveWhy: 32,
  },
  /**
   * Top wash: strong under header/hello/radar, then fades to clear (same idea as clear band above My why).
   */
  topFade: {
    height: 260,
    locations: [0, 0.14, 0.32, 0.78, 1] as const,
    peak: 0.9,
    mid: 0.72,
    low: 0.52,
    tail: 0,
  },
  /**
   * Wash from above "My why" down to "Start focus", where it becomes opaque.
   * Locations are fractions of that span. Alphas apply to the portal shell mask.
   */
  fade: {
    locations: [0, 0.28, 0.55, 0.8, 1] as const,
    /** Must stay 0: a non-zero first stop sits on the clear edge and draws a hard line. */
    alpha0: 0,
    alpha18: 0.38,
    alpha38: 0.62,
    alpha55: 0.86,
    alpha100: 1,
  },
  /**
   * Alternate wash: same clear edge above "My why", then a gradient all the way
   * to the bottom of the page (just above the tab bar). No flat band over the stats.
   */
  fadeFlow: {
    locations: [0, 0.3, 0.55, 0.8, 1] as const,
    alpha0: 0,
    alpha18: 0.32,
    alpha38: 0.62,
    alpha55: 0.86,
    alpha100: 1,
  },
  /**
   * Home illustration. Light top wash for the greeting, clear middle, slight foot.
   * The dock fade owns the readable dark band. `top` crops the flower bed on short frames.
   */
  landscape: {
    contentPosition: 'center' as const,
    locations: [0, 0.24, 0.46, 1] as const,
    topAlpha: 0.18,
    midAlpha: 0.04,
    clearAlpha: 0,
    bottomAlpha: 0.08,
  },
} as const;

/** Icon-only tab bar. Painted with opaque `colors.bg`. */
export const tabBarUi = {
  icon: 28,
  iconFocused: 30,
  /** Detailed glyphs (character, winged sword) read too small at the base size. */
  iconLargeScale: 1.3,
  paddingTop: 10,
  paddingBottomMin: 8,
  minHeight: 56,
  borderWidth: StyleSheet.hairlineWidth,
} as const;

/** Game-style footer: each tab is a round bubble in a palette-tinted rim. */
export const bubbleTabBarUi = {
  bubble: 50,
  bubbleFocused: 58,
  rim: 3,
  icon: 28,
  iconFocused: 33,
  paddingTop: 8,
  paddingBottomMin: 8,
  sideGutter: 10,
} as const;

export const rpgType = {
  button: { fontSize: 17, lineHeight: 21, fontWeight: '600', letterSpacing: 1.4, fontFamily: font.button },
  statLabel: { fontSize: 11, lineHeight: 13, fontWeight: '500', letterSpacing: 0.4 },
  statValue: { fontSize: 16, lineHeight: 18, fontWeight: '600', letterSpacing: 0.2 },
} as const;

/** World leaderboard: podium metals and sizes. Visual only — the ranking rules live in `config/product.ts`. */
export const leaderboardUi = {
  /** Gold, silver, bronze for ranks 1–3. */
  tiers: ['#E8C46A', '#C9D4E3', '#D08A5B'] as const,
  podiumAvatar: { first: 76, other: 58 },
  plinthHeight: { first: 100, second: 82, third: 68 },
  rowAvatar: 40,
  meAvatar: 38,
  sheetAvatar: 92,
} as const;

/**
 * Room around a centred glowing text. Phones cut a text shadow at the edge of the text box, which
 * draws the box as a visible rectangle. The box takes the full width, and the vertical padding lets
 * the glow fade out inside it (the negative margin keeps the layout unchanged).
 * `radius` is the style's `textShadowRadius`; the parent must be as wide as the page.
 */
export function glowRoom(radius: number) {
  const room = Math.ceil(radius * 1.5);
  return { alignSelf: 'stretch', textAlign: 'center', paddingVertical: room, marginVertical: -room } as const;
}
