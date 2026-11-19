import { TabIcon } from '../components/TabIcon';
import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { QuestRow } from '../../domain/quests';
import type { DisciplineResult } from '../../domain/discipline';
import { useWeeklyQuestCount } from '../../hooks/useQuestBoard';
import { en, formatDuration, formatHudClock } from '../../i18n/en';
import { AttentionMotion } from '../components/AttentionMotion';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { HomeWhyQuestCard } from '../components/HomeWhyQuestCard';
import { DisciplineRadar } from '../components/DisciplineRadar';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { HomeDock } from './HomeDockBackdrop';
import { HomeDockFlow } from './HomeDockFlow';
import { HomeMetricsHorizontal, HomeMetricsVertical, type MetricItem } from './HomeMetrics';
import { HomeScreenToolbar } from './HomeScreenToolbar';
import { homeStyles, RADAR_SIZE, RADAR_SIZE_SMALL } from './homeStyles';
import type { HomeLayoutId } from './types';
import { WeekScore } from './WeekScore';
import { tourAnchorRef } from '../tour/tourAnchors';

export interface HomeScreenBodyProps {
  layout: HomeLayoutId;
  name: string;
  whySlogan: string;
  nextQuest: QuestRow | null | undefined;
  focusSec: number | undefined;
  weekFocusSec: number | undefined;
  streakDays: number | undefined;
  /** Discipline of the last 7 days, drawn small in the corner. */
  discipline: DisciplineResult | null | undefined;
  active: unknown;
  flowWash: boolean;
  soundOn: boolean;
  onToggleSound: () => void;
  onToggleDisplay: () => void;
}

export function HomeScreenBody({
  layout,
  name,
  whySlogan,
  nextQuest,
  focusSec,
  weekFocusSec,
  streakDays,
  discipline,
  active,
  flowWash,
  soundOn,
  onToggleSound,
  onToggleDisplay,
}: HomeScreenBodyProps) {
  const router = useRouter();
  const { colors, palette } = useTheme();
  const Dock = flowWash ? HomeDockFlow : HomeDock;
  const loading = '…';

  const streakMetric: MetricItem = {
    icon: 'fire',
    label: en.home.streak.label,
    value: streakDays === undefined ? loading : en.home.streak.days(streakDays),
    a11y: streakDays === undefined ? undefined : en.home.streak.a11y(streakDays),
    onPress: () => router.push({ pathname: '/stats', params: { mode: 'habits' } }),
  };
  const weekly = useWeeklyQuestCount();
  // This week's XP quests, now that Quests > Event holds the campaigns: one touch to the board.
  const questsMetric: MetricItem = {
    icon: 'quests',
    label: en.home.weeklyQuests.label,
    shortLabel: en.home.weeklyQuests.short,
    value: weekly ? en.home.weeklyQuests.value(weekly.done, weekly.total) : loading,
    a11y: weekly ? en.home.weeklyQuests.a11y(weekly.done, weekly.total) : undefined,
    onPress: () => router.push('/quest-board'),
  };
  const todayMetric: MetricItem = {
    icon: 'chart-bar',
    label: en.home.todayFocus.label,
    // Footer layout columns are narrow: use the short label.
    shortLabel: en.home.todayFocus.short,
    value: focusSec === undefined ? loading : formatHudClock(focusSec),
    a11y: focusSec === undefined ? undefined : en.home.todayFocus.a11y(formatDuration(focusSec)),
    onPress: () => router.push('/stats'),
  };

  // Theme, sound and help sit in a row just above the full-width why / next quest cards.
  const questBlock = (
    <View style={homeStyles.questStack}>
      <HomeScreenToolbar soundOn={soundOn} onToggleSound={onToggleSound} systemView={false} onToggleDisplay={onToggleDisplay} />
      <View style={homeStyles.questCardSlot}>
        <HomeWhyQuestCard slogan={whySlogan} quest={nextQuest} />
      </View>
    </View>
  );

  const score = discipline?.score == null ? null : Math.floor(discipline.score);
  const radarBlock = (size: number, slotStyle: { width: number; height: number }) => (
    <View style={homeStyles.radarCol}>
      {discipline ? (
        <>
          {/* Score on its own line, centered over the chart; the label under it, smaller. */}
          <Pressable
            onPress={() => router.push('/stats')}
            accessibilityRole="button"
            accessibilityLabel={score === null ? en.discipline.noScore : en.discipline.scoreA11y(score)}
            style={[homeStyles.disciplineHead, { width: size }]}
          >
            <Text style={[homeStyles.disciplineValue, { color: palette.secondary }]}>{score === null ? '—' : score}</Text>
            <Text style={[homeStyles.disciplineLabel, { color: colors.text }]}>{en.discipline.title}</Text>
          </Pressable>
          {/* Last 7 days only: no dashed comparison in this corner. */}
          <DisciplineRadar
            axes={discipline.axes.map((axis) => ({ ...axis, previous: null }))}
            selected={null}
            onSelect={() => router.push('/stats')}
            onPress={() => router.push('/stats')}
            size={size}
            compact
          />
        </>
      ) : (
        <View style={slotStyle} />
      )}
    </View>
  );

  const helloBlock = (
    <Text style={[homeStyles.helloUi2, { color: colors.text }]} numberOfLines={1}>
      {en.home.hello(name)}
    </Text>
  );
  const weekLead = <WeekScore weekFocusSec={weekFocusSec} />;
  // Greeting and score sit straight on the illustration; the header's wash runs down behind them
  // (see `buildHomeStripBackdrop`) so they read on bright skies without a card.
  const leadBlock = (
    <View style={homeStyles.lead}>
      {helloBlock}
      {weekLead}
    </View>
  );

  const startButton = () => (
    <View ref={tourAnchorRef('start')} collapsable={false} style={homeStyles.startHolo}>
      <AttentionMotion kind="aura">
        <HolographicGameButton
          fullWidth
          tone="active"
          scheme="deep"
          edgeLight
          trailing={<TabIcon name="aventure" size={28} color={colors.text} />}
          label={active ? en.home.resumeSession : en.home.startFocus}
          accessibilityLabel={active ? en.home.resumeSession : en.home.startFocus}
          disabled={active === undefined}
          onPress={() => router.push('/training')}
        />
      </AttentionMotion>
    </View>
  );

  /** Radar and stacked stats, sitting on the shared bottom fade. */
  const dashboardRow = (metrics: readonly MetricItem[]) => (
    <View style={homeStyles.dashRow}>
      <View style={homeStyles.radarHalf}>{radarBlock(RADAR_SIZE, homeStyles.radarSlot)}</View>
      <View style={[homeStyles.divider, { backgroundColor: withAlpha(colors.text, 0.22) }]} />
      <View style={homeStyles.dashStats}>
        <HomeMetricsVertical items={metrics} iconColor={palette.secondary} />
      </View>
    </View>
  );

  let body: ReactNode;
  switch (layout) {
    case '1':
      body = (
        <>
          <View style={homeStyles.topRow}>
            {leadBlock}
            <View style={[homeStyles.radarAside, homeStyles.radarWithStats]}>
              {radarBlock(RADAR_SIZE, homeStyles.radarSlot)}
              <HomeMetricsVertical items={[todayMetric, streakMetric, questsMetric]} iconColor={palette.secondary} />
            </View>
          </View>
          <Dock lead={questBlock} solid={startButton()} />
        </>
      );
      break;
    case '2':
      body = (
        <>
          <View style={homeStyles.topRow}>
            {leadBlock}
            <View style={[homeStyles.radarAside, homeStyles.radarMini]}>
              {radarBlock(RADAR_SIZE_SMALL, homeStyles.radarSlotSmall)}
            </View>
          </View>
          <Dock
            lead={questBlock}
            solid={
              <>
                {startButton()}
                <HomeMetricsHorizontal
                  items={[
                    {
                      ...todayMetric,
                      value: focusSec === undefined ? loading : formatDuration(focusSec),
                    },
                    { ...streakMetric, icon: 'flame-outline' },
                    questsMetric,
                  ]}
                  iconColor={palette.secondary}
                  variant="footer"
                />
              </>
            }
          />
        </>
      );
      break;
    case '3':
      body = (
        <>
          <View>
            <View style={homeStyles.topRow}>
              {leadBlock}
            </View>
            <View style={homeStyles.whyUnderHello}>{questBlock}</View>
          </View>
          <Dock
            solid={
              <View style={homeStyles.dockSolidTight}>
                {startButton()}
                {dashboardRow([todayMetric, streakMetric, questsMetric])}
              </View>
            }
          />
        </>
      );
      break;
  }

  return (
    <View style={homeStyles.scroll}>
      <View style={homeStyles.content}>{body}</View>
    </View>
  );
}
