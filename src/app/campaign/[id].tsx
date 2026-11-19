import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { useCampaignView } from '../../hooks/useCampaigns';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { joinCampaign, keepCampaignQuestAsHabit, leaveCampaign, type CampaignView } from '../../services/campaignService';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { CampaignHeroStatus } from '../../ui/campaigns/CampaignHeroStatus';
import { campaignImage } from '../../ui/campaigns/CampaignBanner';
import { CampaignDayGrid } from '../../ui/campaigns/CampaignDayGrid';
import { CampaignQuestRows } from '../../ui/campaigns/CampaignQuestRows';
import { Button } from '../../ui/components/Button';
import { DeleteButton } from '../../ui/components/DeleteButton';
import { EmptyState } from '../../ui/components/EmptyState';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { withAlpha } from '../../ui/theme/color';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { radius, rpgFont, space, type } from '../../ui/theme/tokens';
import { goBackOr } from '../../ui/navigation/goBackOr';

const t = en.campaigns;
const RATE_PCT = Math.round(PRODUCT.campaigns.successRate * 100);

/** One campaign: its art, joining, today's quests, the recap, progress (numbers + days), then the folded rules. */
export default function CampaignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useCampaignView(id ?? '');
  const view = query.data;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <FeatureScreenHeader title={view?.campaign.title ?? t.caption} showBack />
      {view === null ? <EmptyState message={t.notFound} /> : view ? <CampaignBody view={view} /> : null}
    </ScrollView>
  );
}

function CampaignBody({ view }: { view: CampaignView }) {
  const db = useDb();
  const router = useRouter();
  const today = useToday();
  const { colors } = useTheme();
  const [busy, run] = useSingleFlight();
  const [joinError, setJoinError] = useState<string | null>(null);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const { campaign, summary } = view;
  const color = campaign.color;
  const joined = view.joinedOn !== null;
  const ended = view.phase === 'ended';

  const join = () =>
    run(async () => {
      setJoinError(null);
      if (!(await joinCampaign(db, systemClock, campaign.id))) setJoinError(t.joinFailed);
    });

  const leave = () =>
    run(async () => {
      await leaveCampaign(db, systemClock, campaign.id);
      goBackOr(router, '/quests' as Href);
    });

  // Days won / streak / XP: the success rate already sits in the recap and the bar.
  const stats = summary
    ? [
        { label: t.stats.won, value: `${summary.complete}/${summary.settled}` },
        { label: ended ? t.stats.best : t.stats.streak, value: t.days(ended ? summary.bestStreak : summary.currentStreak) },
        { label: t.stats.xp, value: `${view.xpEarned}` },
      ]
    : [];

  return (
    <>
      <View style={[styles.hero, { borderColor: withAlpha(color, 0.45) }]}>
        <Image source={campaignImage(campaign)} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', withAlpha(colors.abyss, 0.6), withAlpha(colors.abyss, 0.95)]}
          locations={[0.1, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
        <CampaignHeroStatus view={view} today={today} />
      </View>

      {campaign.description ? (
        <Pressable onPress={() => setDescriptionOpen((value) => !value)} accessibilityRole="button">
          <Text style={[styles.body, { color: colors.textMuted }]} numberOfLines={descriptionOpen ? undefined : 3}>
            {campaign.description}
          </Text>
        </Pressable>
      ) : null}

      {!joined && !ended ? (
        <View style={styles.block}>
          <Button label={busy ? t.joining : t.join} icon="flag-plus-outline" loading={busy} onPress={join} />
          <Text style={[styles.note, { color: colors.textFaint }]}>{t.notJoinedHint}</Text>
          {joinError ? <Text style={[styles.note, { color: colors.danger }]}>{joinError}</Text> : null}
        </View>
      ) : null}

      {view.today ? (
        <View style={styles.block}>
          <View style={styles.headRow}>
            <Text style={[styles.section, { color: colors.secondary }]} accessibilityRole="header">
              {t.todayTitle}
            </Text>
            <Text style={[styles.aside, { color: view.today.complete ? color : colors.textFaint }]}>
              {view.today.complete ? t.dayComplete : t.todayCount(view.today.done, view.today.total)}
            </Text>
          </View>
          <CampaignQuestRows campaignId={campaign.id} color={color} day={view.today} />
        </View>
      ) : joined && view.phase === 'upcoming' ? (
        <Text style={[styles.note, { color: colors.textFaint }]}>{t.upcomingHint}</Text>
      ) : null}

      {ended && summary ? (
        <View style={[styles.recap, { borderColor: withAlpha(color, 0.4), backgroundColor: withAlpha(color, 0.08) }]}>
          <MaterialCommunityIcons
            name={summary.success ? 'trophy-variant' : 'flag-checkered'}
            size={34}
            color={summary.success ? color : colors.textMuted}
          />
          <Text style={[styles.recapTitle, { color: colors.text }]}>{summary.success ? t.success : t.recapTitle}</Text>
          <Text style={[styles.body, { color: colors.textMuted, textAlign: 'center' }]}>
            {summary.success ? t.successBody(Math.round(summary.rate * 100)) : t.belowRate(Math.round(summary.rate * 100), RATE_PCT)}
          </Text>
        </View>
      ) : null}

      <View style={styles.block}>
        <Text style={[styles.section, { color: colors.secondary }]} accessibilityRole="header">
          {t.progressTitle}
        </Text>
        {stats.length > 0 ? (
          <View style={styles.stats}>
            {stats.map((stat, index) => (
              <Fragment key={stat.label}>
                {index > 0 ? <View style={[styles.statDivider, { backgroundColor: withAlpha(colors.text, 0.14) }]} /> : null}
                <View style={styles.stat}>
                  <Text style={[styles.statValue, { color: colors.text }]}>{stat.value}</Text>
                  <Text style={[styles.statLabel, { color: colors.textFaint }]} numberOfLines={1}>
                    {stat.label}
                  </Text>
                </View>
              </Fragment>
            ))}
          </View>
        ) : null}
        <CampaignDayGrid cells={view.cells} color={color} />
      </View>

      {ended && summary ? (
        <View style={styles.block}>
          <Text style={[styles.section, { color: colors.secondary }]} accessibilityRole="header">
            {t.keep}
          </Text>
          <Text style={[styles.note, { color: colors.textFaint }]}>{t.keepHint}</Text>
          {campaign.quests.map((quest) => {
            const done = summary.perQuest.find((item) => item.questId === quest.id)?.done ?? 0;
            const kept = view.keptQuestIds.includes(quest.id);
            return (
              <View key={quest.id} style={[styles.questRecap, { borderBottomColor: colors.divider }]}>
                <View style={styles.questCopy}>
                  <Text style={[styles.questTitle, { color: colors.text }]} numberOfLines={1}>
                    {quest.title}
                  </Text>
                  <Text style={[styles.note, { color: colors.textMuted }]}>{t.perQuest(done, summary.settled)}</Text>
                </View>
                {quest.kind === 'check' ? (
                  <Button
                    label={kept ? t.kept : t.keep}
                    icon={kept ? 'check' : 'plus'}
                    variant="ghost"
                    disabled={kept || busy}
                    onPress={() =>
                      run(async () => {
                        await keepCampaignQuestAsHabit(db, systemClock, newId, campaign.id, quest.id);
                      })
                    }
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      <View style={styles.block}>
        <Pressable
          onPress={() => setRulesOpen((value) => !value)}
          style={({ pressed }) => [styles.headRow, pressed && styles.pressed]}
          accessibilityRole="button"
          aria-expanded={rulesOpen}
        >
          <Text style={[styles.section, { color: colors.textMuted }]}>{t.rulesToggle}</Text>
          <MaterialCommunityIcons name={rulesOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
        </Pressable>
        {rulesOpen
          ? t.rules(campaign.dayXp, campaign.finishXp, RATE_PCT).map((line) => (
              <View key={line} style={styles.rule}>
                <View style={[styles.ruleDot, { backgroundColor: color }]} />
                <Text style={[styles.note, styles.ruleText, { color: colors.textMuted }]}>{line}</Text>
              </View>
            ))
          : null}
      </View>

      {joined ? <DeleteButton label={t.leave} body={t.leaveConfirm} onConfirm={leave} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.lg },
  hero: {
    height: 220,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  body: { ...type.body },
  note: { ...type.caption },
  block: { gap: space.sm },
  headRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  section: { ...type.h2, fontSize: 13.5, lineHeight: 17, fontFamily: rpgFont.hud },
  aside: { ...type.caption, fontFamily: rpgFont.hudMedium },
  recap: {
    alignItems: 'center',
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  recapTitle: { fontFamily: rpgFont.display, fontSize: 24, lineHeight: 30 },
  stats: { flexDirection: 'row', alignItems: 'stretch' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statDivider: { width: StyleSheet.hairlineWidth },
  statValue: { fontFamily: rpgFont.display, fontSize: 22, lineHeight: 26, fontVariant: ['tabular-nums'] },
  statLabel: { ...type.caption, fontSize: 11 },
  questRecap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  questCopy: { flex: 1, gap: 2 },
  questTitle: { ...type.h2 },
  rule: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  ruleDot: { width: 5, height: 5, borderRadius: 3, marginTop: 6 },
  ruleText: { flex: 1 },
  pressed: { opacity: 0.6 },
});
