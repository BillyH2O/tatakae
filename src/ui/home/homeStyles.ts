import { StyleSheet } from 'react-native';

import { font } from '../theme/fonts';
import { homeHud, homeStage, rpgFont, space } from '../theme/tokens';

/** Dark halo under text drawn straight on the illustration, so it stays readable on bright art. */
const TEXT_SHADOW = {
  textShadowColor: 'rgba(0, 0, 0, 0.9)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 10,
} as const;

export const RADAR_SIZE = 128;
export const RADAR_SIZE_SMALL = 96;

export const homeStyles = StyleSheet.create({
  scroll: { flex: 1 },
  /**
   * No `ScrollView`: this fills the fixed space between the header and the tab bar. `topRow`
   * (or the UI 3 lead block) keeps its natural size; `fadeDock` (`flex: 1`) takes whatever is
   * left, and its own fade spacer is what shrinks on a short screen — see `dockFadeRise`.
   */
  content: {
    flex: 1,
    paddingHorizontal: homeHud.margin,
    paddingTop: space.sm,
    paddingBottom: 0,
    gap: space.md,
    overflow: 'visible',
  },
  /** Theme, sound and support: a vertical column just above the why / next quest cards, right-aligned. */
  toolRow: {
    flexDirection: 'column',
    gap: 8,
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    // Same inset as the quest card and the Start focus capsule, so the right edges line up.
    marginHorizontal: homeStage.button.marginHorizontal,
  },
  /** Toolbar on top, why and next quest cards below, both full width. */
  questStack: { flexDirection: 'column', alignItems: 'stretch', gap: space.xs },
  /** Full content width. */
  questCardSlot: { alignSelf: 'stretch' },
  /** "Discipline 67" over the mini radar. */
  /** Score over the mini radar, same width as the chart so both share one center line. */
  disciplineHead: { alignItems: 'center', marginBottom: 2 },
  disciplineValue: {
    fontFamily: font.button,
    fontSize: 26,
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    ...TEXT_SHADOW,
  },
  disciplineLabel: {
    fontFamily: rpgFont.hud,
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    textAlign: 'center',
    ...TEXT_SHADOW,
  },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  lead: { flex: 1, minWidth: 0 },
  /** Pinned to the right content gutter (mirrors `lead` / hello on the left). */
  radarAside: { flexShrink: 0, marginLeft: 'auto', alignItems: 'flex-end' },
  helloUi2: {
    fontSize: homeStage.greeting.size,
    lineHeight: homeStage.greeting.line,
    fontFamily: homeStage.greeting.family,
    fontWeight: homeStage.greeting.weight,
    ...TEXT_SHADOW,
  },
  /** "This week, focused for": small line over the score. */
  weekKicker: {
    marginTop: space.sm,
    maxWidth: homeHud.weekLeadMaxWidth,
    fontSize: 17,
    lineHeight: 22,
    fontFamily: rpgFont.hud,
    fontWeight: '500',
    ...TEXT_SHADOW,
  },
  /** The week's focus time: the score of the screen. */
  weekScore: {
    fontFamily: font.button,
    fontSize: 48,
    lineHeight: 56,
    fontVariant: ['tabular-nums'],
    ...TEXT_SHADOW,
  },
  whyUnderHello: { marginTop: space.md },
  radarCol: { alignItems: 'flex-end' },
  radarHalf: { flex: 1, alignItems: 'center' },
  radarSlot: { width: RADAR_SIZE, height: RADAR_SIZE },
  radarSlotSmall: { width: RADAR_SIZE_SMALL, height: RADAR_SIZE_SMALL },
  radarMini: { width: RADAR_SIZE_SMALL, alignItems: 'flex-end' },
  radarWithStats: { alignItems: 'flex-end', gap: space.sm },
  band: {
    marginHorizontal: -homeHud.margin,
    paddingHorizontal: homeHud.margin,
    paddingTop: 56,
    paddingBottom: space.md,
  },
  dashRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dashStats: { flex: 1, minWidth: 0 },
  divider: { width: 1, alignSelf: 'stretch', opacity: 0.6 },
  footer: { gap: space.md },
  footerTight: { gap: space.md },
  /** Same footprint as the ice Start focus capsule, for the holographic stand-in. */
  startHolo: {
    alignSelf: 'stretch',
    marginHorizontal: homeStage.button.marginHorizontal,
  },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 30,
    minHeight: 58,
    paddingHorizontal: space.lg,
  },
  startCompact: { alignSelf: 'stretch', minHeight: 50 },
  startLabelPlain: { fontSize: 16, lineHeight: 20, fontFamily: rpgFont.hudMedium, textTransform: 'none' },
  startEssentiel: {
    minHeight: homeStage.button.height,
    borderRadius: homeStage.button.radius,
    gap: homeStage.button.playGap,
    paddingVertical: 0,
  },
  startEssentielTitle: {
    fontSize: homeStage.button.titleSize,
    lineHeight: homeStage.button.titleLine,
    fontFamily: rpgFont.hudMedium,
    fontWeight: homeStage.button.titleWeight,
    textAlign: 'center',
  },
  startEssentielHint: {
    fontSize: homeStage.button.hintSize,
    lineHeight: homeStage.button.hintLine,
    fontFamily: rpgFont.hud,
    fontWeight: homeStage.button.hintWeight,
    textAlign: 'center',
  },
  startCopy: { alignItems: 'center' },
  glassDock: {
    flex: 1,
    justifyContent: 'flex-end',
    marginHorizontal: -homeHud.margin,
    paddingTop: 88,
    paddingBottom: space.md,
    paddingHorizontal: homeHud.margin,
    gap: space.md,
  },
  fadeDock: {
    flex: 1,
    alignSelf: 'stretch',
    marginHorizontal: -homeHud.margin,
    paddingBottom: homeStage.dock.paddingBottom,
  },
  /** Flexible: grows to `fadeRise` when there's room, shrinks to `fadeRiseMin` when there isn't. */
  dockFadeRise: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: homeStage.dock.fadeRise,
    minHeight: homeStage.dock.fadeRiseMin,
  },
  dockFadeRiseFlow: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: homeStage.dock.fadeRiseFlow,
    minHeight: homeStage.dock.fadeRiseMin,
  },
  dockBackdrop: {
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  dockStack: {
    gap: homeStage.dock.stackGap,
    paddingHorizontal: homeHud.margin,
    zIndex: 1,
  },
  dockStackNoLead: { gap: 0 },
  /** Solid dock: `solid` is wrapped for layout; keep the same gaps as Flow inside the block. */
  dockSolidBlock: { gap: homeStage.dock.stackGap },
  /** UI 3: focus button flush with the radar/stats row (no extra dock stack gap). */
  dockSolidTight: { gap: 0 },
  startLabel: { fontSize: 18, lineHeight: 22, fontFamily: rpgFont.button, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
