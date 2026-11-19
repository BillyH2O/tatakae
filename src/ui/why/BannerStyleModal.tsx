import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { Chip } from '../components/Chip';
import { QUEST_GLOW_EFFECT_ICONS, QUEST_GLOW_EFFECTS } from '../components/QuestCardGlow';
import { SessionFocusModal } from '../components/SessionFocusModal';
import { useTheme } from '../theme/ThemeProvider';
import {
  BANNER_ICON_BGS,
  BANNER_ICON_SIZES,
  BANNER_ICON_STYLES,
  rpgFont,
  SKILL_CARD_BANDS,
  SKILL_CARD_FRAMES,
  SKILL_CARD_HEIGHTS,
  SKILL_CARD_SHADES,
  SKILL_CARD_TEXT_PLACES,
  SKILL_CARD_TONES,
  space,
} from '../theme/tokens';
import type { BannerPart, BannerStyle } from './bannerStyle';

const lab = en.bannerLab;
const PARTS: readonly BannerPart[] = ['caption', 'subtitle', 'meter', 'progress', 'edge', 'chevron'];
const MAX_HEIGHT = 440;
/** Band shapes; the progress edge is a Show toggle so it combines with any of them. */
const SHAPES = SKILL_CARD_BANDS.filter((band) => band !== 'edge');

/**
 * Header style button's panel, applied live to the list behind. With `preview` it keeps to the
 * essentials (view, counter, card size, filigree) over a sample; without it, every banner filter.
 */
export function BannerStyleModal({
  visible,
  value,
  defaults,
  parts = PARTS,
  preview,
  counter = true,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: BannerStyle;
  defaults: BannerStyle;
  /** Show toggles offered on this screen. */
  parts?: readonly BannerPart[];
  /** Essentials only, with this sample of the current look. */
  preview?: (look: BannerStyle) => ReactNode;
  /** Essentials: offer the percent / steps counter. */
  counter?: boolean;
  onChange: (next: BannerStyle) => void;
  onClose: () => void;
}) {
  const set = <K extends keyof BannerStyle>(key: K, next: BannerStyle[K]) => onChange({ ...value, [key]: next });
  const choices = <K extends keyof BannerStyle>(
    key: K,
    label: string,
    items: readonly BannerStyle[K][],
    labels: Record<string, string>,
  ) => (
    <Row label={label}>
      {items.map((item) => (
        <Chip
          key={String(item)}
          size="compact"
          label={labels[String(item)] ?? String(item)}
          selected={value[key] === item}
          onPress={() => set(key, item)}
        />
      ))}
    </Row>
  );

  return (
    <SessionFocusModal
      visible={visible}
      onClose={onClose}
      wide
      badgeIcon="palette-outline"
      title={en.bannerStyle.title}
      playOpenEffect={false}
      actions={[
        { label: en.bannerStyle.done, variant: 'primary', onPress: onClose },
        {
          label: en.bannerStyle.reset,
          variant: 'ghost',
          onPress: () => onChange(defaults),
        },
      ]}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.panel}>
        {preview ? (
          <>
            <View style={styles.essentials}>
              {choices('view', en.bannerStyle.view, ['list', 'cards'], en.bannerStyle.views)}
              {counter ? choices('counter', en.bannerStyle.counter, ['percent', 'steps'], en.bannerStyle.counters) : null}
              {choices('height', en.bannerStyle.size, SKILL_CARD_HEIGHTS, en.bannerStyle.sizes)}
              <Row label={en.bannerStyle.filigree}>
                {(['off', 'on'] as const).map((item) => {
                  const frame = item === 'on' ? 'glowFiligree' : 'glow';
                  return (
                    <Chip
                      key={item}
                      size="compact"
                      label={en.bannerStyle.filigreeOptions[item]}
                      selected={value.frame === frame}
                      onPress={() => set('frame', frame)}
                    />
                  );
                })}
              </Row>
            </View>
            <Row label={en.bannerStyle.preview}>
              <View style={styles.preview}>{preview(value)}</View>
            </Row>
          </>
        ) : (
          <>
            <Row label={lab.menu.show}>
              {parts.map((part) => (
                <Chip
                  key={part}
                  size="compact"
                  icon={value[part] ? 'checkbox-marked-outline' : 'checkbox-blank-outline'}
                  label={en.bannerStyle.parts[part]}
                  selected={value[part]}
                  onPress={() => set(part, !value[part])}
                />
              ))}
            </Row>
            {choices('band', lab.menu.band, SHAPES, Object.fromEntries(SHAPES.map((b) => [b, lab.bands[b].title])))}
            {choices('tone', lab.menu.tone, SKILL_CARD_TONES, lab.tones)}
            {choices('shade', lab.menu.shade, SKILL_CARD_SHADES, lab.shades)}
            {choices('textPlace', lab.menu.textPlace, SKILL_CARD_TEXT_PLACES, lab.textPlaces)}
            {choices('height', lab.menu.height, SKILL_CARD_HEIGHTS, lab.heights)}
            {choices('iconStyle', lab.menu.icon, BANNER_ICON_STYLES, lab.iconStyles)}
            {choices('iconSize', en.bannerStyle.iconSize, BANNER_ICON_SIZES, en.bannerStyle.iconSizes)}
            {choices('iconBg', en.bannerStyle.iconBg, BANNER_ICON_BGS, en.bannerStyle.iconBgs)}
            {choices('frame', lab.menu.frame, SKILL_CARD_FRAMES, lab.frames)}
            <Row label={lab.menu.glow}>
              {QUEST_GLOW_EFFECTS.map((item) => (
                <Chip
                  key={item}
                  size="compact"
                  icon={QUEST_GLOW_EFFECT_ICONS[item]}
                  label={en.cardGallery.effects[item].title}
                  selected={value.glowEffect === item}
                  onPress={() => set('glowEffect', item)}
                />
              ))}
            </Row>
          </>
        )}
      </ScrollView>
    </SessionFocusModal>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.choices}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: MAX_HEIGHT, alignSelf: 'stretch' },
  panel: { gap: space.md },
  row: { gap: space.xs },
  label: { fontFamily: rpgFont.hud, fontSize: 12, fontWeight: '600' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  preview: { width: '100%', pointerEvents: 'none' },
  /** Several short filters per line. */
  essentials: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.lg, rowGap: space.md },
});
