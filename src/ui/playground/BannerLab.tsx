import type { ImageSource } from 'expo-image';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { en } from '../../i18n/en';
import { Chip } from '../components/Chip';
import { FeatureCard } from '../components/FeatureCard';
import { QUEST_GLOW_EFFECT_ICONS, QUEST_GLOW_EFFECTS, type QuestGlowEffect } from '../components/QuestCardGlow';
import { QUEST_ICON_EFFECTS, type QuestIconEffect } from '../components/QuestIconGlyph';
import { SegmentedControl } from '../components/SegmentedControl';
import { SKILL_CARD_WALLPAPERS } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import {
  BANNER_ICON_BGS,
  BANNER_ICON_SIZES,
  BANNER_ICON_STYLES,
  playgroundUi,
  questUi,
  rpgFont,
  SKILL_CARD_BANDS,
  SKILL_CARD_FRAMES,
  SKILL_CARD_HEIGHTS,
  SKILL_CARD_SHADES,
  SKILL_CARD_TEXT_PLACES,
  SKILL_CARD_TONES,
  skillCardUi,
  space,
  trainingBannerHeight,
  type BannerIconBg,
  type BannerIconSize,
  type BannerIconStyle,
  type BannerIconTone,
  type SkillCardBand,
  type SkillCardFrame,
  type SkillCardHeight,
  type SkillCardShade,
  type SkillCardTextPlace,
  type SkillCardTone,
} from '../theme/tokens';
import { trainingFeatures } from '../training/catalog';
import { SkillWallpaperCard, type SkillWallpaperCardProps } from '../why/SkillWallpaperCard';
import { PlaygroundGrid, type PlaygroundLayout } from './PlaygroundGrid';

const copy = en.bannerLab;
const SWATCH = 28;
const QUEST_COLORS = PRODUCT.habits.colorPalette.slice(0, 10);

type LabView = 'all' | 'menu';

const TRAINING_ART: Record<string, string> = {
  pomodoro: copy.images.pomodoro,
  quests: copy.images.quest,
  appBlocker: copy.images.block,
  journal: copy.images.journal,
  competence: copy.images.competence,
};

/** Every world wallpaper, then the Training menu art. */
const IMAGES: readonly { key: string; label: string; source: ImageSource }[] = [
  ...SKILL_CARD_WALLPAPERS.map((source, index) => ({
    key: `world${index + 1}`,
    label: copy.images.wallpaper(index + 1),
    source,
  })),
  ...trainingFeatures.flatMap((feature) => {
    const label = TRAINING_ART[feature.id];
    return label ? [{ key: feature.id, label, source: feature.image }] : [];
  }),
];

/** Look of one sample: everything but the content, color and image. */
type CardLook = Pick<
  SkillWallpaperCardProps,
  | 'band'
  | 'tone'
  | 'shade'
  | 'textPlace'
  | 'height'
  | 'frame'
  | 'glowEffect'
  | 'glowLit'
  | 'glowTint'
  | 'iconEffect'
  | 'glowBorder'
  | 'glowSpotScale'
>;

/** What the banner shows: the same frame tried on each kind of content in the app. */
type BannerContent = keyof typeof copy.contents;
const BANNER_CONTENTS: readonly BannerContent[] = ['competence', 'quest', 'journal', 'training'];

type BannerPart = keyof typeof copy.parts;
const BANNER_PARTS: readonly BannerPart[] = ['caption', 'subtitle', 'progress', 'edge', 'meter', 'check', 'chevron'];

/** Per content: its glyph, sample progress, and the parts and icon it starts with. */
const CONTENT_SETUP: Record<
  BannerContent,
  { icon: string; done: number; total: number; parts: readonly BannerPart[]; iconStyle: BannerIconStyle }
> = {
  competence: { icon: 'flag-variant', done: 3, total: 7, parts: ['caption', 'meter'], iconStyle: 'none' },
  quest: { icon: 'book-open-page-variant', done: 1, total: 3, parts: ['caption', 'progress', 'meter', 'check'], iconStyle: 'tile' },
  journal: { icon: 'emoticon-happy-outline', done: 0, total: 0, parts: ['caption', 'subtitle'], iconStyle: 'round' },
  training: { icon: 'timer-sand', done: 0, total: 0, parts: ['subtitle', 'chevron'], iconStyle: 'diamond' },
};

/** Border widths and light sizes to try on the glow frame. */
const GLOW_BORDERS: readonly number[] = [1, 1.5, 2, 3, 4];
const GLOW_SPOTS: readonly number[] = [1, 1.3, 1.7, 2.2];

/** Training menu layout: art on the right, shade from the left, copy in the middle of a short row. */
const TRAINING_LAYOUT: CardLook = { band: 'fade', shade: 'left', textPlace: 'middle', height: 'compact' };

/**
 * Combos. `content` pins what the combo shows (with that content's parts and icon) instead of the
 * menu's; `themeColor` paints it in the theme accent rather than the quest color; `reference`
 * shows the current Training card itself.
 */
const PRESETS: readonly {
  key: keyof typeof copy.presets;
  look: CardLook;
  content?: BannerContent;
  themeColor?: boolean;
  reference?: boolean;
}[] = [
  {
    key: 'pickCompetence',
    content: 'competence',
    look: {
      band: 'edge',
      tone: 'tint',
      shade: 'bottom',
      textPlace: 'bottom',
      height: 'regular',
      frame: 'glow',
      glowEffect: 'travel',
      glowLit: true,
      glowTint: false,
      glowBorder: 2,
      glowSpotScale: 1,
    },
  },
  {
    key: 'pickTraining',
    content: 'training',
    themeColor: true,
    look: { ...TRAINING_LAYOUT, tone: 'theme', frame: 'filigree' },
  },
  { key: 'trainingToday', content: 'training', reference: true, look: {} },
  {
    key: 'trainingGlow',
    look: { ...TRAINING_LAYOUT, tone: 'tint', frame: 'glow', glowEffect: 'pulsar', glowLit: true },
  },
  {
    key: 'poster',
    look: { band: 'strip', tone: 'tint', shade: 'full', textPlace: 'bottom', height: 'tall', frame: 'plain' },
  },
  {
    key: 'hero',
    look: { band: 'tab', tone: 'tint', shade: 'bottom', textPlace: 'bottom', frame: 'glow', glowEffect: 'pulsar3', glowLit: true, glowTint: true },
  },
  {
    key: 'relic',
    look: { band: 'fade', tone: 'tint', shade: 'bottom', textPlace: 'bottom', frame: 'glow', glowEffect: 'orbit', glowLit: true },
  },
  {
    key: 'scanner',
    look: { band: 'strip', tone: 'theme', shade: 'bottom', textPlace: 'bottom', frame: 'glow', glowEffect: 'scan', glowLit: true },
  },
  {
    key: 'twin',
    look: { band: 'fade', tone: 'color', shade: 'bottom', textPlace: 'bottom', frame: 'glow', glowEffect: 'twin', glowLit: true, glowTint: true },
  },
  {
    key: 'ember',
    look: { band: 'edge', tone: 'tint', shade: 'bottom', textPlace: 'bottom', frame: 'glow', glowEffect: 'flicker', glowLit: false },
  },
  {
    key: 'beat',
    look: { band: 'fade', tone: 'theme', shade: 'top', textPlace: 'top', frame: 'glow', glowEffect: 'beat', glowLit: true },
  },
];

/**
 * Banner lab: one wallpaper banner tried on competence, quest, journal and training content.
 * Everything in the menu applies to every sample; `All` lists every band shape and every quest
 * light, `Menu` the ones picked. Combos set their own band, shade, text, height and frame.
 */
export function BannerLab({ place }: { place: PlaygroundLayout }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [view, setView] = useState<LabView>('all');
  const [color, setColor] = useState<string>(QUEST_COLORS[0] ?? PRODUCT.habits.defaultColor);
  const [imageKey, setImageKey] = useState(IMAGES[0]?.key ?? '');
  const [frame, setFrame] = useState<SkillCardFrame>('glow');
  const [band, setBand] = useState<SkillCardBand>('fade');
  const [tone, setTone] = useState<SkillCardTone>('tint');
  const [shade, setShade] = useState<SkillCardShade>('bottom');
  const [textPlace, setTextPlace] = useState<SkillCardTextPlace>('bottom');
  const [height, setHeight] = useState<SkillCardHeight>('regular');
  const [content, setContent] = useState<BannerContent>('competence');
  const [parts, setParts] = useState<readonly BannerPart[]>(CONTENT_SETUP.competence.parts);
  const [iconStyle, setIconStyle] = useState<BannerIconStyle>(CONTENT_SETUP.competence.iconStyle);
  const [iconTone, setIconTone] = useState<BannerIconTone>('white');
  const [iconSize, setIconSize] = useState<BannerIconSize>('medium');
  const [iconBg, setIconBg] = useState<BannerIconBg>('solid');
  const [checked, setChecked] = useState(false);
  const [glowEffect, setGlowEffect] = useState<QuestGlowEffect>('travel');
  const [glowLit, setGlowLit] = useState(true);
  const [glowTint, setGlowTint] = useState(false);
  const [iconEffect, setIconEffect] = useState<QuestIconEffect>('none');
  const [glowBorder, setGlowBorder] = useState<number>(skillCardUi.glowBorder);
  const [glowSpotScale, setGlowSpotScale] = useState<number>(skillCardUi.glowSpotScale);
  const image = (IMAGES.find((item) => item.key === imageKey) ?? IMAGES[0])?.source ?? SKILL_CARD_WALLPAPERS[0];
  const bands = view === 'all' ? SKILL_CARD_BANDS : [band];
  const glows = view === 'all' ? QUEST_GLOW_EFFECTS : [glowEffect];
  const look: CardLook = {
    band,
    tone,
    shade,
    textPlace,
    height,
    frame,
    glowEffect,
    glowLit,
    glowTint,
    iconEffect,
    glowBorder,
    glowSpotScale,
  };
  const pickContent = (next: BannerContent) => {
    setContent(next);
    setParts(CONTENT_SETUP[next].parts);
    setIconStyle(CONTENT_SETUP[next].iconStyle);
  };
  const togglePart = (part: BannerPart) =>
    setParts((current) => (current.includes(part) ? current.filter((item) => item !== part) : [...current, part]));

  /** One banner; `pinned` shows that content with its own parts and icon instead of the menu's. */
  const sample = (override: CardLook, pinned?: BannerContent, sampleColor = color) => {
    const what = pinned ?? content;
    const text = copy.contents[what];
    const setup = CONTENT_SETUP[what];
    const shownParts = pinned ? setup.parts : parts;
    const shows = (part: BannerPart) => shownParts.includes(part);
    const done = shows('check') && checked ? setup.total : setup.done;
    return (
      <SkillWallpaperCard
        title={text.title}
        domain={text.caption}
        color={sampleColor}
        image={image}
        done={done}
        total={setup.total}
        ratio={setup.total > 0 ? done / setup.total : 0}
        icon={setup.icon}
        iconStyle={pinned ? setup.iconStyle : iconStyle}
        iconTone={iconTone}
        iconSize={iconSize}
        iconBg={iconBg}
        caption={shows('caption')}
        subtitle={shows('subtitle') ? text.subtitle : undefined}
        progress={shows('progress')}
        meter={shows('meter') ? text.meter : null}
        chevron={shows('chevron')}
        edgeProgress={shows('edge')}
        check={
          shows('check')
            ? { checked, label: copy.checkA11y(text.title, checked), onToggle: () => setChecked((value) => !value) }
            : undefined
        }
        {...look}
        {...override}
        accessibilityLabel={`${text.title}, ${text.meter}`}
      />
    );
  };

  return place(
    <>
      <Text style={[styles.body, { color: colors.textMuted }]}>{copy.intro}</Text>

      <SegmentedControl<LabView>
        options={[
          { value: 'all', label: copy.views.all, icon: 'view-list' },
          { value: 'menu', label: copy.views.menu, icon: 'menu' },
        ]}
        value={view}
        onChange={setView}
        accessibilityLabel={copy.views.a11y}
      />

      <View style={styles.menu}>
        <MenuRow label={copy.menu.content}>
          {BANNER_CONTENTS.map((item) => (
            <Chip
              key={item}
              size="compact"
              label={copy.contents[item].label}
              selected={content === item}
              onPress={() => pickContent(item)}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.show}>
          {BANNER_PARTS.map((item) => (
            <Chip
              key={item}
              size="compact"
              icon={parts.includes(item) ? 'checkbox-marked-outline' : 'checkbox-blank-outline'}
              label={copy.parts[item]}
              selected={parts.includes(item)}
              onPress={() => togglePart(item)}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.color}>
          {QUEST_COLORS.map((swatch) => (
            <Pressable
              key={swatch}
              onPress={() => setColor(swatch)}
              accessibilityRole="radio"
              aria-checked={color === swatch}
              accessibilityLabel={copy.menu.swatchA11y(swatch)}
              hitSlop={6}
              style={[
                styles.swatch,
                { backgroundColor: swatch, borderColor: color === swatch ? colors.text : 'transparent' },
              ]}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.image}>
          {IMAGES.map((item) => (
            <Chip
              key={item.key}
              size="compact"
              label={item.label}
              selected={imageKey === item.key}
              onPress={() => setImageKey(item.key)}
            />
          ))}
        </MenuRow>
        <Choices label={copy.menu.tone} items={SKILL_CARD_TONES} labels={copy.tones} value={tone} onChange={setTone} />
        <Choices label={copy.menu.shade} items={SKILL_CARD_SHADES} labels={copy.shades} value={shade} onChange={setShade} />
        <Choices
          label={copy.menu.textPlace}
          items={SKILL_CARD_TEXT_PLACES}
          labels={copy.textPlaces}
          value={textPlace}
          onChange={setTextPlace}
        />
        <Choices label={copy.menu.height} items={SKILL_CARD_HEIGHTS} labels={copy.heights} value={height} onChange={setHeight} />
        {view === 'menu' ? (
          <MenuRow label={copy.menu.band}>
            {SKILL_CARD_BANDS.map((item) => (
              <Chip
                key={item}
                size="compact"
                label={copy.bands[item].title}
                selected={band === item}
                onPress={() => setBand(item)}
              />
            ))}
          </MenuRow>
        ) : null}
        <Choices label={copy.menu.frame} items={SKILL_CARD_FRAMES} labels={copy.frames} value={frame} onChange={setFrame} />
        <Choices
          label={copy.menu.icon}
          items={BANNER_ICON_STYLES}
          labels={copy.iconStyles}
          value={iconStyle}
          onChange={setIconStyle}
        />
        {iconStyle !== 'none' ? (
          <>
            <Choices
              label={en.bannerStyle.iconSize}
              items={BANNER_ICON_SIZES}
              labels={en.bannerStyle.iconSizes}
              value={iconSize}
              onChange={setIconSize}
            />
            <Choices
              label={en.bannerStyle.iconBg}
              items={BANNER_ICON_BGS}
              labels={en.bannerStyle.iconBgs}
              value={iconBg}
              onChange={setIconBg}
            />
            <Choices
              label={copy.menu.iconTone}
              items={['white', 'color'] as const}
              labels={copy.iconTones}
              value={iconTone}
              onChange={setIconTone}
            />
            <Choices
              label={copy.menu.iconEffect}
              items={QUEST_ICON_EFFECTS}
              labels={en.cardGallery.iconEffects}
              value={iconEffect}
              onChange={setIconEffect}
            />
          </>
        ) : null}
        <MenuRow label={copy.menu.glow}>
          {QUEST_GLOW_EFFECTS.map((item) => (
            <Chip
              key={item}
              size="compact"
              icon={QUEST_GLOW_EFFECT_ICONS[item]}
              label={en.cardGallery.effects[item].title}
              selected={glowEffect === item}
              onPress={() => setGlowEffect(item)}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.glowState}>
          {([true, false] as const).map((lit) => (
            <Chip
              key={String(lit)}
              size="compact"
              label={lit ? copy.glowStates.lit : copy.glowStates.open}
              selected={glowLit === lit}
              onPress={() => setGlowLit(lit)}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.glowTint}>
          {([false, true] as const).map((tint) => (
            <Chip
              key={String(tint)}
              size="compact"
              label={tint ? copy.glowTints.tinted : copy.glowTints.plain}
              selected={glowTint === tint}
              onPress={() => setGlowTint(tint)}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.glowBorder}>
          {GLOW_BORDERS.map((item) => (
            <Chip
              key={item}
              size="compact"
              label={`${item} px`}
              selected={glowBorder === item}
              onPress={() => setGlowBorder(item)}
            />
          ))}
        </MenuRow>
        <MenuRow label={copy.menu.glowSpot}>
          {GLOW_SPOTS.map((item) => (
            <Chip
              key={item}
              size="compact"
              label={`×${item}`}
              selected={glowSpotScale === item}
              onPress={() => setGlowSpotScale(item)}
            />
          ))}
        </MenuRow>
      </View>
    </>,
    <View style={styles.content}>
      <Section title={copy.presetsSection} intro={copy.presetsIntro}>
        {PRESETS.map((preset) => (
          <Variant key={preset.key} title={copy.presets[preset.key].title} body={copy.presets[preset.key].body}>
            {preset.reference ? (
              <View style={{ height: trainingBannerHeight(Math.min(width, playgroundUi.tileWidth)) }}>
                <FeatureCard
                  title={copy.contents.training.title}
                  subtitle={copy.contents.training.subtitle}
                  image={image}
                  icon="timer-sand"
                  onPress={() => undefined}
                  accessibilityLabel={copy.presets.trainingToday.title}
                />
              </View>
            ) : (
              sample(preset.look, preset.content, preset.themeColor ? colors.secondary : color)
            )}
          </Variant>
        ))}
      </Section>

      <Section title={copy.bandSection} intro={copy.bandSectionIntro}>
        {bands.map((item) => (
          <Variant key={item} title={copy.bands[item].title} body={copy.bands[item].body}>
            {sample({ band: item })}
          </Variant>
        ))}
      </Section>

      <Section title={copy.glowSection} intro={copy.glowSectionIntro}>
        {glows.map((item) => (
          <Variant key={item} title={en.cardGallery.effects[item].title} body={en.cardGallery.effects[item].body}>
            {sample({ frame: frame === 'glowFiligree' ? frame : 'glow', glowEffect: item })}
          </Variant>
        ))}
      </Section>
    </View>
  );
}

/** Labelled row of choices in the menu. */
function MenuRow({ label, children }: { label: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.menuRow}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.choices}>{children}</View>
    </View>
  );
}

/** Menu row picking one of a few named options. */
function Choices<T extends string>({
  label,
  items,
  labels,
  value,
  onChange,
}: {
  label: string;
  items: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <MenuRow label={label}>
      {items.map((item) => (
        <Chip key={item} size="compact" label={labels[item]} selected={value === item} onPress={() => onChange(item)} />
      ))}
    </MenuRow>
  );
}

function Section({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
        {title}
      </Text>
      {intro ? <Text style={[styles.body, { color: colors.textMuted }]}>{intro}</Text> : null}
      <PlaygroundGrid>{children}</PlaygroundGrid>
    </View>
  );
}

/** One variant: its name, what changes, then the sample. */
function Variant({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.variant}>
      <Text style={[styles.label, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.body, { color: colors.textMuted }]}>{body}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg },
  body: {
    fontFamily: rpgFont.hud,
    fontSize: questUi.font.rowMeta + 1,
    lineHeight: 18,
  },
  menu: { gap: space.md, maxWidth: playgroundUi.menuMaxWidth },
  menuRow: { gap: space.xs },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    borderWidth: 2,
  },
  section: { gap: space.md },
  sectionTitle: {
    fontFamily: rpgFont.display,
    fontSize: questUi.font.section,
  },
  variant: { gap: space.xs },
  label: {
    fontFamily: rpgFont.hudMedium,
    fontSize: questUi.font.rowMeta,
    marginTop: space.xs,
  },
});
