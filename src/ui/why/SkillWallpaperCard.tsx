import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon, Polyline } from 'react-native-svg';

import { en } from '../../i18n/en';
import { FrameCorners } from '../components/FeatureCard';
import { QuestCardGlow, type QuestGlowEffect } from '../components/QuestCardGlow';
import { QuestIconGlyph, type QuestIconEffect } from '../components/QuestIconGlyph';
import { QuestCheck, QuestIcon, QuestProgress } from '../components/QuestJournalParts';
import { mixHex, withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import {
  questCard,
  rpgFont,
  SKILL_CARD_DEFAULT_BAND,
  SKILL_CARD_DEFAULT_TONE,
  skillCardBandPaint,
  skillCardHeight,
  skillCardUi,
  space,
  BANNER_ICON_SCALE,
  type BannerIconBg,
  type BannerIconSize,
  type BannerIconStyle,
  type BannerIconTone,
  type SkillCardBand,
  type SkillCardFrame,
  type SkillCardHeight,
  type SkillCardLayout,
  type SkillCardShade,
  type SkillCardTextPlace,
  type SkillCardTone,
  type ThemeColors,
} from '../theme/tokens';

export interface SkillWallpaperCardProps {
  title: string;
  domain: string;
  /** Quest (domain) color: frame, icon, bar, and the band unless `tone` keeps it to the theme. */
  color: string;
  image: ImageSource;
  done: number;
  total: number;
  ratio: number;
  /** Shape under the copy. */
  band?: SkillCardBand;
  /** Color of that band: theme night, night tinted with the quest color, or the quest color. */
  tone?: SkillCardTone;
  /** Where the shade comes from. */
  shade?: SkillCardShade;
  /** Where the copy sits. */
  textPlace?: SkillCardTextPlace;
  height?: SkillCardHeight;
  frame?: SkillCardFrame;
  /** `banner` — copy alone; `quest` — the quest card's icon tile and progress bar beside the copy. */
  layout?: SkillCardLayout;
  /** `glow` frame only: light animation, as on the quest cards. */
  glowEffect?: QuestGlowEffect;
  /** `glow` frame only: finished-quest light (lit border, halo) or the open-quest corner light. */
  glowLit?: boolean;
  /** `glow` frame only: more of the quest color in the frame. */
  glowTint?: boolean;
  /** `glow` frame only: thickness of the lit border. */
  glowBorder?: number;
  /** `glow` frame only: size of the travel and twin lights. */
  glowSpotScale?: number;
  /** Motion of the glyph when an icon is shown. */
  iconEffect?: QuestIconEffect;
  /** Glyph name (MaterialCommunityIcons); the competence card uses the flag. */
  icon?: string;
  /** Icon mark before the copy; defaults to `tile` with the quest layout, `none` otherwise. */
  iconStyle?: BannerIconStyle;
  /** White glyph lit by the color, or a glyph in the color itself. */
  iconTone?: BannerIconTone;
  /** Small line above the title (the domain on a competence card). */
  caption?: boolean;
  /** Line under the title; hidden when empty. */
  subtitle?: string;
  /** Progress bar under the copy; defaults to on with the quest layout. */
  progress?: boolean;
  /** Text on the right in place of the step count; `null` hides it. */
  meter?: string | null;
  /** Quest check on the right, as on a quest card. */
  check?: { checked: boolean; label: string; onToggle: () => void };
  /** Chevron at the right end, as on the Training menu. */
  chevron?: boolean;
  /** Progress line along the bottom edge, whatever the band shape (the `edge` band always has it). */
  edgeProgress?: boolean;
  /** Grow to the parent's height (the `height` choice becomes the minimum), e.g. to fill the Training screen. */
  fill?: boolean;
  /** Icon mark size. */
  iconSize?: BannerIconSize;
  /** Icon background: the solid fill, or see-through over the art. */
  iconBg?: BannerIconBg;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel: string;
}

/**
 * Wallpaper banner (competence card mode, and the playground's trials for quests, journal and
 * training): the art behind, the copy on a band painted from the theme or the quest color.
 */
export function SkillWallpaperCard({
  title,
  domain,
  color,
  image,
  done,
  total,
  ratio,
  band = SKILL_CARD_DEFAULT_BAND,
  tone = SKILL_CARD_DEFAULT_TONE,
  shade = 'bottom',
  textPlace = 'bottom',
  height = 'regular',
  frame = 'glow',
  layout = 'banner',
  glowEffect = 'travel',
  glowLit = true,
  glowTint = false,
  glowBorder = skillCardUi.glowBorder,
  glowSpotScale = skillCardUi.glowSpotScale,
  iconEffect = 'none',
  icon = 'flag-variant',
  iconStyle,
  iconTone = 'white',
  caption = true,
  subtitle,
  progress,
  meter,
  check,
  chevron = false,
  edgeProgress = false,
  fill = false,
  iconSize = 'medium',
  iconBg = 'solid',
  onPress,
  onLongPress,
  accessibilityLabel,
}: SkillWallpaperCardProps) {
  const { colors: theme } = useTheme();
  const paint = skillCardBandPaint(theme, color, band, tone);
  const quest = layout === 'quest';
  const mark = iconStyle ?? (quest ? 'tile' : 'none');
  const bar = progress ?? quest;
  const counter = meter === undefined ? en.monPourquoi.stepsProgress(done, total) : meter;
  const counterColor = total > 0 || meter ? theme.text : theme.textMuted;
  // More than a caption and a title: the shade reaches further so the extra lines stay readable.
  const tall = mark !== 'none' || bar || Boolean(subtitle);
  const top = textPlace === 'top';
  const accent = tone === 'theme' ? theme.secondary : color;
  const edgeColor = paint.progress ?? (edgeProgress ? accent : null);

  const text = (
    <View style={[styles.copy, styles.inert]}>
      {caption ? (
        <Text
          style={[styles.domain, { color: paint.onColor ? theme.text : paint.strip ? theme.textMuted : accent }]}
          numberOfLines={1}
        >
          {domain}
        </Text>
      ) : null}
      <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
      {bar ? (
        <View style={styles.questBar}>
          <QuestProgress ratio={ratio} color={color} flat colorMode="parts" colorTrack />
        </View>
      ) : null}
    </View>
  );
  const copy =
    mark === 'none' ? (
      text
    ) : (
      <View style={[styles.questRow, styles.inert]}>
        <BannerIcon
          kind={mark}
          icon={icon}
          color={color}
          tone={iconTone}
          lit={glowLit}
          effect={iconEffect}
          night={theme.night}
          scale={BANNER_ICON_SCALE[iconSize]}
          glass={iconBg === 'glass'}
        />
        {text}
      </View>
    );
  const trailing = (
    <>
      {counter ? (
        <Text style={[styles.counter, styles.inert, { color: counterColor }]} numberOfLines={1}>
          {counter}
        </Text>
      ) : null}
      {check ? (
        <QuestCheck
          color={color}
          phase={check.checked ? 'done' : 'idle'}
          label={check.label}
          onPress={check.onToggle}
        />
      ) : null}
      {chevron ? (
        <MaterialCommunityIcons
          name="chevron-right"
          size={skillCardUi.chevron}
          color={withAlpha(accent, 0.8)}
          style={styles.inert}
        />
      ) : null}
    </>
  );

  // The card's press area sits behind the copy, so the quest check above it gets its own taps.
  const art = (
    <View
      style={[
        styles.art,
        fill ? { flex: 1, minHeight: skillCardHeight(height) } : { height: skillCardHeight(height) },
        { justifyContent: PLACE[textPlace] },
      ]}
    >
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={!onPress}
        style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        <Image
          source={image}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={shade === 'left' ? 'right' : 'center'}
          pointerEvents="none"
        />
      </Pressable>
      {shade === 'full' ? (
        <View style={[StyleSheet.absoluteFill, styles.inert, { backgroundColor: paint.dim }]} />
      ) : (
        <LinearGradient
          colors={[...paint.fade]}
          locations={[...skillCardUi.shadeLocations]}
          {...SHADE_DIRECTION[shade]}
          style={[styles.inert, SHADE_BOX[shade], tall && shade !== 'left' && styles.shadeTall]}
        />
      )}
      {band === 'tab' ? (
        <View style={[styles.strip, styles.passThrough]}>
          <TabShape fill={paint.strip ?? ''} line={paint.line ?? accent} tab={paint.tab ?? ''} flip={top} />
          <View style={[styles.info, styles.tabInfo, styles.passThrough]}>
            {copy}
            <View style={[styles.tabCounter, styles.passThrough]}>{trailing}</View>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.passThrough,
            paint.strip
              ? [
                  styles.strip,
                  { backgroundColor: paint.strip, borderColor: paint.line ?? accent },
                  top ? styles.stripLineBottom : styles.stripLineTop,
                ]
              : undefined,
          ]}
        >
          <View style={[styles.info, paint.strip ? styles.stripInfo : styles.fadeInfo, styles.passThrough]}>
            {copy}
            {trailing}
          </View>
        </View>
      )}
      {edgeColor ? (
        <View style={[styles.progressTrack, styles.inert]}>
          <QuestProgress ratio={ratio} color={edgeColor} flat colorMode="parts" colorTrack edge />
        </View>
      ) : null}
    </View>
  );

  const filigree = frame === 'glowFiligree';
  const glow = frame === 'glow' || filigree;
  return (
    <View style={[styles.wrap, glow && styles.glowWrap, fill && styles.fill]}>
      {glow ? (
        <QuestCardGlow
          color={color}
          paint={theme}
          done={glowLit}
          effect={glowEffect}
          tinted={glowTint}
          pulseHalo
          spotScale={glowSpotScale}
          borderWidth={filigree ? 0 : glowBorder}
          fill={fill}
        >
          {art}
          {filigree ? (
            <>
              <View style={[styles.boxBorder, styles.inert, { borderColor: withAlpha(color, 0.62) }]} />
              <FrameCorners color={withAlpha(color, 0.62)} />
            </>
          ) : null}
        </QuestCardGlow>
      ) : (
        framed(frame, color, theme, art, fill)
      )}
    </View>
  );
}

const PLACE = { bottom: 'flex-end', middle: 'center', top: 'flex-start' } as const;

/** Gradient direction: clear over the art, dark where the shade comes from. */
const SHADE_DIRECTION = {
  bottom: { start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } },
  top: { start: { x: 0.5, y: 1 }, end: { x: 0.5, y: 0 } },
  left: { start: { x: 1, y: 0.5 }, end: { x: 0, y: 0.5 } },
} as const;

function framed(
  frame: Exclude<SkillCardFrame, 'glow' | 'glowFiligree'>,
  color: string,
  theme: ThemeColors,
  art: ReactNode,
  fill: boolean,
) {
  if (frame === 'filigree') {
    const line = withAlpha(color, 0.62);
    return (
      <View style={[styles.box, fill && styles.fill, { backgroundColor: theme.nightRaised, boxShadow: `0 0 12px ${withAlpha(color, 0.3)}` }]}>
        {art}
        <View pointerEvents="none" style={[styles.boxBorder, { borderColor: line }]} />
        <FrameCorners color={line} />
      </View>
    );
  }
  return <View style={[styles.box, fill && styles.fill, { backgroundColor: theme.nightRaised }]}>{art}</View>;
}

/** Icon mark before the copy: quest tile, round medallion, diamond outline, or the glyph alone. */
function BannerIcon({
  kind,
  icon,
  color,
  tone,
  lit,
  effect,
  night,
  scale,
  glass,
}: {
  kind: Exclude<BannerIconStyle, 'none'>;
  icon: string;
  color: string;
  tone: BannerIconTone;
  lit: boolean;
  effect: QuestIconEffect;
  night: string;
  scale: number;
  glass: boolean;
}) {
  const glyph = (size: number) => (
    <QuestIconGlyph
      icon={icon}
      base={tone === 'white' ? '#FFFFFF' : color}
      light={tone === 'white' ? color : mixHex(color, '#FFFFFF', 0.55)}
      effect={effect}
      size={size}
    />
  );
  if ((kind === 'tile' || kind === 'round') && glass) {
    // Frosted glass: a faint white fill and a colored rim, the art showing through.
    const size = Math.round(skillCardUi.questTile * scale);
    return (
      <View
        style={[
          styles.glassTile,
          {
            width: size,
            height: size,
            borderRadius: kind === 'round' ? size / 2 : questCard.shared.tileRadius,
            borderColor: withAlpha(color, 0.75),
            backgroundColor: withAlpha('#FFFFFF', skillCardUi.iconGlass),
          },
        ]}
      >
        {glyph(Math.round(questCard.shared.icon * scale))}
      </View>
    );
  }
  if (kind === 'tile' || kind === 'round') {
    return (
      <QuestIcon
        icon={icon}
        color={color}
        phase={lit ? 'done' : 'idle'}
        flat
        colorMode="parts"
        round={kind === 'round'}
        size={Math.round(skillCardUi.questTile * scale)}
        renderGlyph={(_glyph, size) => glyph(size)}
      />
    );
  }
  if (kind === 'diamond') {
    const d = Math.round((skillCardUi.questTile + 6) * scale);
    return (
      <View style={[styles.diamond, { width: d, height: d }]}>
        <Svg width={d} height={d} viewBox="0 0 46 46" style={StyleSheet.absoluteFill}>
          <Polygon
            points="23,3 43,23 23,43 3,23"
            fill={glass ? withAlpha('#FFFFFF', skillCardUi.iconGlass) : withAlpha(night, 0.6)}
            stroke={withAlpha(color, 0.85)}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </Svg>
        {glyph(Math.round(skillCardUi.diamondGlyph * scale))}
      </View>
    );
  }
  return <View style={styles.glyphOnly}>{glyph(Math.round(skillCardUi.plainGlyph * scale))}</View>;
}

/**
 * Strip cut at the corner facing the art, with a darker angled tab on the right for the counter.
 * Built from fixed-size pieces, so it needs no measuring. `flip` turns it upside down for copy at
 * the top of the card.
 */
function TabShape({ fill, line, tab, flip }: { fill: string; line: string; tab: string; flip: boolean }) {
  const s = skillCardUi.slant;
  const w = skillCardUi.stripLine;
  return (
    <View style={[StyleSheet.absoluteFill, styles.inert, flip && styles.flipY]}>
      <View style={[styles.tabBody, { top: s, width: s, backgroundColor: fill }]} />
      <View style={[styles.tabBody, { left: s, right: 0, backgroundColor: fill }]} />
      <Svg width={s} height={s} style={styles.tabCorner}>
        <Polygon points={`0,${s} ${s},0 ${s},${s}`} fill={fill} />
        <Polyline points={`0,${s} ${s},0`} fill="none" stroke={line} strokeWidth={w} />
      </Svg>
      <View style={[styles.tabEnd, { backgroundColor: tab }]} />
      <Svg width={s} height="100%" viewBox={`0 0 ${s} 1`} preserveAspectRatio="none" style={styles.tabSlant}>
        <Polygon points={`${s},0 ${s},1 0,1`} fill={tab} />
      </Svg>
      {/* Over the counter tab as well: the line runs the whole top edge. */}
      <View style={[styles.tabLine, { left: s, height: w, backgroundColor: line }]} />
    </View>
  );
}

const RADIUS = questCard.shared.radius;

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: questCard.shared.glowPad,
    paddingVertical: questCard.shared.glowPad,
    overflow: 'hidden',
  },
  /** Lets the finished-quest halo fade out naturally instead of being cut at the padding. */
  glowWrap: { overflow: 'visible' },
  fill: { flex: 1 },
  box: { borderRadius: RADIUS, overflow: 'hidden' },
  boxBorder: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: RADIUS, borderWidth: 1.25 },
  art: { overflow: 'hidden' },
  pressed: { opacity: questCard.shared.pressOpacity },
  shadeTall: { height: skillCardUi.shadeHeightQuest },
  strip: {
    minHeight: skillCardUi.stripHeight,
    // Same room above and below, so the icon and copy stay centered on the strip.
    paddingVertical: space.xs + skillCardUi.bottomRoom,
    justifyContent: 'center',
  },
  stripLineTop: { borderTopWidth: skillCardUi.stripLine },
  stripLineBottom: { borderBottomWidth: skillCardUi.stripLine },
  flipY: { transform: [{ scaleY: -1 }] },
  tabBody: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  tabCorner: { position: 'absolute', top: 0, left: 0 },
  tabLine: { position: 'absolute', top: 0, right: 0 },
  tabEnd: { position: 'absolute', top: 0, bottom: 0, right: 0, width: skillCardUi.tabWidth },
  tabSlant: { position: 'absolute', top: 0, bottom: 0, right: skillCardUi.tabWidth },
  info: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: skillCardUi.padX },
  fadeInfo: { paddingRight: skillCardUi.padX, paddingVertical: skillCardUi.padBottom },
  stripInfo: { paddingRight: skillCardUi.padX },
  tabInfo: { alignItems: 'center' },
  tabCounter: {
    minWidth: skillCardUi.tabWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  copy: { flex: 1, minWidth: 0 },
  /** Taps go through to the card behind, except on children that take them (the quest check). */
  passThrough: { pointerEvents: 'box-none' },
  inert: { pointerEvents: 'none' },
  questRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: questCard.shared.gap },
  questBar: { marginTop: space.xs },
  subtitle: {
    fontFamily: rpgFont.hud,
    fontSize: skillCardUi.domainSize,
    lineHeight: skillCardUi.domainLine,
  },
  diamond: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  glassTile: { alignItems: 'center', justifyContent: 'center', flexShrink: 0, borderWidth: 1.25 },
  glyphOnly: { flexShrink: 0 },
  domain: {
    fontFamily: rpgFont.hud,
    fontSize: skillCardUi.domainSize,
    lineHeight: skillCardUi.domainLine,
    fontWeight: '600',
  },
  title: {
    fontFamily: rpgFont.display,
    fontSize: skillCardUi.titleSize,
    lineHeight: skillCardUi.titleLine,
  },
  counter: {
    fontFamily: questCard.shared.counterFamily,
    fontSize: skillCardUi.counterSize,
    fontWeight: '600',
    fontVariant: ['lining-nums', 'tabular-nums'],
    flexShrink: 0,
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: skillCardUi.progressLine,
  },
});

/** Box the shade covers, on the side it comes from. */
const SHADE_BOX = StyleSheet.create({
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: skillCardUi.shadeHeight },
  top: { position: 'absolute', left: 0, right: 0, top: 0, height: skillCardUi.shadeHeight },
  left: { position: 'absolute', left: 0, top: 0, bottom: 0, width: skillCardUi.shadeWidth },
});
