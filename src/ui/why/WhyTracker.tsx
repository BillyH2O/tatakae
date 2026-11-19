import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { listWhyDomains } from '../../db/repositories';
import type { WhyDomain, WhyObjective } from '../../domain/types';
import { objectiveProgress, objectiveStatus } from '../../domain/whyProgress';
import { useQuery } from '../../hooks/useQuery';
import { en } from '../../i18n/en';
import { Button } from '../components/Button';
import { playUiEffect } from '../audio/playUiEffect';
import { CategoryFilterSelector } from '../components/CategoryFilterSelector';
import { FeatureScreenHeader, HeaderActionRow, HeaderChip } from '../components/FeatureScreenHeader';
import { QuestCardGlow } from '../components/QuestCardGlow';
import { QuestFilterCell } from '../components/QuestFilterCell';
import { QuestIconGlyph } from '../components/QuestIconGlyph';
import { QuestIcon, QuestProgress } from '../components/QuestJournalParts';
import { skillCardWallpaper, storedImageSource } from '../theme/themeArt';
import { useTheme } from '../theme/ThemeProvider';
import { questCard, questCardFlatShell, questUi, space, type } from '../theme/tokens';
import { BannerStyleModal } from './BannerStyleModal';
import { COMPETENCE_BANNER_STYLE, finishedShade, useBannerStyle, type BannerStyle } from './bannerStyle';
import { OBJECTIVE_ICON } from './objectiveLook';
import { SkillWallpaperCard } from './SkillWallpaperCard';

function statusCopy(status: ReturnType<typeof objectiveStatus>): string {
  if (status === 'toPlan') return en.monPourquoi.statusToPlan;
  if (status === 'complete') return en.monPourquoi.statusComplete;
  return en.monPourquoi.statusInProgress;
}

/** Share of the objective's steps done, beside the card in place of a status pill. */
function ProgressPercent({ percent, color }: { percent: number | null; color: string }) {
  const { colors } = useTheme();
  const value = percent ?? 0;
  return (
    <Text style={[styles.percent, { color: value > 0 ? color : colors.textMuted }]} accessibilityElementsHidden>
      {`${value}%`}
    </Text>
  );
}

type ObjectiveCardProps = { domain: WhyDomain; objective: WhyObjective };

/** Progress, step meter, opener and screen-reader label shared by the list and card layouts. */
function useObjectiveCard({ domain, objective }: ObjectiveCardProps) {
  const router = useRouter();
  const progress = objectiveProgress(objective.steps);
  const status = objectiveStatus(objective.steps);
  const meter =
    progress.total === 0 ? en.monPourquoi.addStepHint : en.monPourquoi.stepsProgress(progress.done, progress.total);
  const open = () => {
    playUiEffect('button');
    router.push({
      pathname: '/mon-pourquoi/objective/[id]',
      params: { id: objective.id },
    } as Href);
  };
  const label = `${en.monPourquoi.objectiveCardA11y(
    objective.title,
    domain.name,
    progress.done,
    progress.total,
    progress.percent,
  )}. ${statusCopy(status)}`;
  return { progress, meter, open, label };
}

/** List layout: every skill card wears the finished-quest look (lit border, travelling light). */
function ObjectiveCard({ domain, objective }: ObjectiveCardProps) {
  const { colors: theme } = useTheme();
  const { progress, meter, open, label } = useObjectiveCard({ domain, objective });
  const color = objective.color ?? domain.color;
  const icon = objective.icon ?? OBJECTIVE_ICON;
  const shell = questCardFlatShell(color, 'done', 'parts', theme);

  return (
    <View style={[styles.questWrap, styles.glowWrap]}>
      <QuestCardGlow color={color} paint={theme} done effect="travel">
        <View style={styles.questBody}>
          <Pressable
            onPress={open}
            style={({ pressed }) => [styles.questMain, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={label}
          >
            <QuestIcon
              icon={icon}
              color={color}
              phase="done"
              flat
              colorMode="parts"
              renderGlyph={(_glyph, size) => (
                <QuestIconGlyph icon={icon} base="#FFFFFF" light={color} effect="none" size={size} />
              )}
            />
            <View style={styles.questCopy}>
              <View style={styles.titleRow}>
                <Text style={[styles.questTitle, styles.titleFlex, { color: theme.text }]} numberOfLines={1}>
                  {objective.title}
                </Text>
                <Text style={[styles.questCounter, { color: shell.counter }]}>{meter}</Text>
              </View>
              <QuestProgress ratio={progress.ratio ?? 0} color={color} flat colorMode="parts" />
            </View>
          </Pressable>
          <ProgressPercent percent={progress.percent} color={color} />
        </View>
      </QuestCardGlow>
    </View>
  );
}

/** Card layout: the objective on its wallpaper, band and frame from the skill color. */
function ObjectiveWallpaperCard({ domain, objective, look }: ObjectiveCardProps & { look: BannerStyle }) {
  const { progress, open, label } = useObjectiveCard({ domain, objective });
  return (
    <SkillWallpaperCard
      title={objective.title}
      domain={domain.name}
      color={objective.color ?? domain.color}
      icon={objective.icon ?? OBJECTIVE_ICON}
      image={storedImageSource(objective.image) ?? skillCardWallpaper(objective.id)}
      done={progress.done}
      total={progress.total}
      ratio={progress.ratio ?? 0}
      band={look.band}
      tone={look.tone}
      shade={finishedShade(look, (progress.ratio ?? 0) >= 1)}
      textPlace={look.textPlace}
      height={look.height}
      frame={look.frame}
      glowEffect={look.glowEffect}
      iconStyle={look.iconStyle}
      iconSize={look.iconSize}
      iconBg={look.iconBg}
      caption={look.caption}
      meter={look.meter ? (look.counter === 'percent' ? `${progress.percent ?? 0}%` : undefined) : null}
      edgeProgress={look.edge}
      progress={look.progress}
      chevron={look.chevron}
      onPress={open}
      accessibilityLabel={label}
    />
  );
}

/**
 * Competence page body. The header holds Add objective, like Add Quest on the Quests page; the cog
 * at the end of the domain filters opens the Skill categories page, like Manage categories for quests.
 */
export function WhyTracker({ title }: { title: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const query = useQuery(['why'], listWhyDomains);
  const domains = query.data ?? [];
  const [filter, setFilter] = useState('all');
  const [look, setLook] = useBannerStyle(APP_STATE_KEYS.competenceBannerStyle, COMPETENCE_BANNER_STYLE);
  const cardMode = look.view === 'cards';
  const [styling, setStyling] = useState(false);
  const selected = domains.find((domain) => domain.id === filter) ?? null;
  const filterValue = selected ? filter : 'all';
  const cards = (selected ? [selected] : domains).flatMap((domain) =>
    domain.objectives.map((objective) => ({ domain, objective })),
  );

  const openComposer = () =>
    router.push({ pathname: '/competence/new', params: selected ? { categoryId: selected.id } : {} } as Href);
  const openTemplates = () => router.push('/competence/templates' as Href);

  return (
    <>
      <FeatureScreenHeader
        title={title}
        showBack
        trailing={
          <HeaderActionRow>
            <HeaderChip
              icon="palette-outline"
              accessibilityLabel={en.bannerStyle.open}
              onPress={() => setStyling(true)}
            />
            <HeaderChip
              icon="plus"
              label={en.monPourquoi.addObjective}
              accessibilityLabel={en.monPourquoi.addObjective}
              onPress={openComposer}
            />
          </HeaderActionRow>
        }
      />
      <View style={styles.section}>
        <View style={styles.filterSlot}>
          <CategoryFilterSelector
            options={[
              { key: 'all', label: en.monPourquoi.allDomains, all: true },
              ...domains.map((domain) => ({ key: domain.id, label: domain.name })),
            ]}
            selectedKey={filterValue}
            onSelect={setFilter}
            manageHref={'/settings/skill-categories' as Href}
          />
          <QuestFilterCell
            value={en.monPourquoi.templates}
            icon="book-open-page-variant-outline"
            framed
            chevron={false}
            onPress={openTemplates}
            accessibilityLabel={en.monPourquoi.browseTemplates}
          />
        </View>

        <BannerStyleModal
          visible={styling}
          value={look}
          preview={(draft) => {
            const first = cards[0];
            if (!first) return null;
            return draft.view === 'cards' ? (
              <ObjectiveWallpaperCard domain={first.domain} objective={first.objective} look={draft} />
            ) : (
              <ObjectiveCard domain={first.domain} objective={first.objective} />
            );
          }}
          defaults={COMPETENCE_BANNER_STYLE}
          parts={['caption', 'meter', 'progress', 'edge', 'chevron']}
          onChange={setLook}
          onClose={() => setStyling(false)}
        />

        {cards.length === 0 ? (
          <View style={styles.empty}>
            <Text style={[styles.meta, { color: colors.textMuted }]}>{en.monPourquoi.objectivesEmpty}</Text>
            <Button label={en.monPourquoi.createObjective} icon="plus" onPress={openComposer} />
            <Button
              label={en.monPourquoi.browseTemplates}
              icon="book-open-page-variant-outline"
              variant="ghost"
              onPress={openTemplates}
            />
          </View>
        ) : null}
        {cards.length > 0 ? (
          <View style={styles.cardList}>
            {cards.map(({ domain, objective }) =>
              cardMode ? (
                <ObjectiveWallpaperCard key={objective.id} domain={domain} objective={objective} look={look} />
              ) : (
                <ObjectiveCard key={objective.id} domain={domain} objective={objective} />
              ),
            )}
          </View>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  trailing: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  empty: { gap: space.sm },
  section: { gap: space.md },
  /** Category chip rail with the templates button after it. */
  filterSlot: {
    minHeight: questUi.filterRowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  cardList: { gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  titleFlex: { flex: 1 },
  questWrap: {
    paddingHorizontal: questCard.shared.glowPad,
    paddingVertical: questCard.shared.glowPad,
    overflow: 'hidden',
  },
  /** Lets the finished-quest halo fade out naturally instead of being cut at the padding. */
  glowWrap: { overflow: 'visible' },
  questBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: questCard.shared.gap,
    paddingLeft: questCard.shared.padLeft,
    paddingRight: questCard.shared.padRight,
    paddingVertical: questCard.shared.padY,
  },
  questMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: questCard.shared.gap,
    minWidth: 0,
  },
  questCopy: {
    flex: 1,
    minWidth: 0,
    paddingRight: space.xs,
  },
  domainLabel: { ...type.caption, fontWeight: '600', marginBottom: 2 },
  questTitle: {
    fontFamily: questCard.shared.titleFamily,
    fontSize: questCard.shared.titleSize,
    lineHeight: questCard.shared.titleLine,
    fontWeight: questCard.shared.titleWeight,
  },
  questCounter: {
    marginTop: questCard.shared.titleToCounter,
    marginBottom: questCard.shared.counterToBar,
    fontFamily: questCard.shared.counterFamily,
    fontSize: questCard.shared.counterSize,
    lineHeight: questCard.shared.counterLine,
    fontWeight: questCard.shared.counterWeight,
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
  percent: {
    fontFamily: questCard.shared.counterFamily,
    fontSize: questCard.shared.titleSize,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  meta: { ...type.caption },
  pressed: { opacity: questCard.shared.pressOpacity },
});
