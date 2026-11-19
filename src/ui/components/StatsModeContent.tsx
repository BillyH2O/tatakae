import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { habitDailyCounts, habitDisplayRange } from '../../domain/habits';
import { hasAnyFocus, type PeriodRange, type StatsChartView, type StatsViewMode } from '../../domain/stats';
import type { LocalDate } from '../../domain/types';
import { useHabitRegularity, useHeatmap, useSessionHistory, type StatsView } from '../../hooks/useStats';
import { useFeatureSparklines } from '../../hooks/useFeatureSparklines';
import { useHabitsSparklines } from '../../hooks/useHabitsSparklines';
import { useScreenTimeSource, useScreenTimeStats } from '../../hooks/useScreenTime';
import { usePomodoroSparklines } from '../../hooks/usePomodoroSparklines';
import { useSummarySparklines } from '../../hooks/useSummarySparklines';
import { en, formatDuration } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';
import { BarChart } from './BarChart';
import { Button } from './Button';
import { HabitRegularityCard } from './HabitRegularityCard';
import { HabitStackChart } from './HabitStackChart';
import { Heatmap } from './Heatmap';
import { Panel } from './Panel';
import { LastSessionCard } from './SessionRow';
import { StatsBlockerMode } from './StatsBlockerMode';
import { StatsScreenTimeMode } from './StatsScreenTimeMode';
import { StatsDomainSection } from './StatsDomainSection';
import { CharacterSection } from './CharacterSection';
import { DisciplineSection } from './DisciplineSection';
import { StatsFormSection } from './StatsFormSection';
import { StatsSummaryMetricCard } from './StatsSummaryMetricCard';
import { StatsSummaryMetricList, type SummaryMetric } from './StatsSummaryMetricList';

interface Props {
  mode: StatsViewMode;
  selected: LocalDate;
  today: LocalDate;
  range: PeriodRange;
  view: StatsView | undefined;
  chart: StatsChartView;
  periodLabel: string;
  onChart: (chart: StatsChartView) => void;
  /** Habits tab: per-habit grids (`grid`) or one stacked chart (`histogram`). */
  habitChart: StatsChartView;
  onHabitChart: (chart: StatsChartView) => void;
  /** Switches the tab (a Summary tile opens the Screen tab on the same period). */
  onMode: (mode: StatsViewMode) => void;
}

/** Charts that change with the selected mode. By domain for Pomodoro sits above session history. */
export function StatsModeContent({
  mode,
  selected,
  today,
  range,
  view,
  chart,
  periodLabel,
  onChart,
  habitChart,
  onHabitChart,
  onMode,
}: Props) {
  if (mode === 'summary') {
    return <SummaryMode today={today} range={range} view={view} periodLabel={periodLabel} onMode={onMode} />;
  }
  if (mode === 'habits') {
    return (
      <HabitsMode
        today={today}
        range={range}
        selected={selected}
        periodLabel={periodLabel}
        chart={habitChart}
        onChart={onHabitChart}
      />
    );
  }
  // Screen time and the blocker on one page: both are about the phone.
  if (mode === 'screen') {
    return (
      <View style={styles.stack}>
        <StatsScreenTimeMode today={today} range={range} periodLabel={periodLabel} />
        <StatsBlockerMode today={today} range={range} periodLabel={periodLabel} />
      </View>
    );
  }
  return (
    <PomodoroMode today={today} range={range} view={view} chart={chart} periodLabel={periodLabel} onChart={onChart} />
  );
}

function SummaryMode({
  today,
  range,
  view,
  periodLabel,
  onMode,
}: {
  today: LocalDate;
  range: PeriodRange;
  view: StatsView | undefined;
  periodLabel: string;
  onMode: (mode: StatsViewMode) => void;
}) {
  const router = useRouter();
  const sparks = useSummarySparklines(range, today);
  const features = useFeatureSparklines(range, today);
  const screenSource = useScreenTimeSource();
  const screen = useScreenTimeStats(range, today, null);
  const copy = en.stats.summary.features;
  const screenMeasured = screenSource?.kind === 'measured';
  const screenValue = !screenMeasured ? en.home.screenTime.unavailable : screen ? formatDuration(screen.totalSec) : '…';

  const focusValue = view === undefined ? '…' : formatDuration(view.kpis.focusSec);
  const totals = sparks.missions.totals;
  const missionsValue =
    totals === null
      ? '…'
      : totals.total === 0
        ? en.stats.tiles.none
        : en.home.questProgress.ratio(totals.done, totals.total);

  const { blocker, journal, skills } = features;
  // No native blocking here and nothing recorded: say so instead of showing a 0 that looks measured.
  const blockerUnavailable = blocker.unavailable;
  const blockerValue = blockerUnavailable
    ? en.home.screenTime.unavailable
    : blocker.sec === null
      ? '…'
      : formatDuration(blocker.sec);
  const journalTotals = journal.totals;
  const journalValue =
    journalTotals === null
      ? '…'
      : journalTotals.planned === 0
        ? en.stats.tiles.none
        : en.home.questProgress.ratio(journalTotals.done, journalTotals.planned);
  const skillsValue =
    skills.totals === null
      ? '…'
      : skills.totals.total === 0
        ? en.stats.tiles.none
        : en.home.questProgress.ratio(skills.totals.done, skills.totals.total);

  const metrics: SummaryMetric[] = [
    {
      key: 'focus',
      icon: 'timer-outline',
      label: en.stats.tiles.total,
      value: focusValue,
      spark: sparks.focus.metric,
      hint: en.stats.summary.focusInfo,
    },
    {
      key: 'missions',
      icon: 'sword-cross',
      label: en.home.questProgress.missions,
      value: missionsValue,
      spark: sparks.missions.metric,
      hint: en.stats.summary.missionsInfo,
    },
    {
      key: 'journal',
      icon: 'notebook-outline',
      label: copy.journal,
      value: journalValue,
      spark: journal.metric,
      hint: copy.journalInfo,
      onPress: () => router.push('/journal'),
    },
    // Measured on Android only; elsewhere "—", never simulated. The Screen tab says why.
    {
      key: 'screen',
      icon: 'cellphone',
      label: en.home.screenTime.label,
      value: screenValue,
      spark: screenMeasured ? (screen?.spark ?? null) : null,
      showChange: screenMeasured && Boolean(screen?.spark),
      hint: screenMeasured ? en.stats.summary.screenInfo : en.stats.summary.screenUnavailableInfo,
      onPress: () => onMode('screen'),
    },
    {
      key: 'blocker',
      icon: 'shield-lock-outline',
      label: copy.blocker,
      value: blockerValue,
      spark: blockerUnavailable ? null : blocker.metric,
      showChange: !blockerUnavailable,
      note: blockerUnavailable ? copy.blockerUnavailable : undefined,
      hint: copy.blockerInfo,
      onPress: () => onMode('screen'),
    },
    {
      key: 'skills',
      icon: 'family-tree',
      label: copy.skills,
      value: skillsValue,
      spark: null,
      showChange: false,
      note: copy.skillsNote,
      hint: copy.skillsInfo,
      onPress: () => router.push('/competence'),
    },
  ];

  return (
    <View style={styles.stack}>
      {/* Discipline first (moves with the period), then Character (slowly), then the features. */}
      <DisciplineSection range={range} today={today} periodLabel={periodLabel} />
      <CharacterSection range={range} today={today} periodLabel={periodLabel} />
      <StatsSummaryMetricList metrics={metrics} />
    </View>
  );
}

function HabitsMode({
  today,
  range,
  selected,
  periodLabel,
  chart,
  onChart,
}: {
  today: LocalDate;
  range: PeriodRange;
  selected: LocalDate;
  periodLabel: string;
  chart: StatsChartView;
  onChart: (chart: StatsChartView) => void;
}) {
  const router = useRouter();
  const copy = useStatsCopy();
  const sparks = useHabitsSparklines(range, today);
  const habitViews = useHabitRegularity(today, range);
  const shown = habitDisplayRange(range);
  const dayCounts = useMemo(
    () =>
      habitViews
        ? habitDailyCounts(
            habitViews.map((habitView) => ({ color: habitView.habit.color, grid: habitView.grid })),
            shown.from,
            shown.to,
            today,
          )
        : undefined,
    [habitViews, shown.from, shown.to, today],
  );

  const completionTotals = sparks.completion.totals;
  const completionsValue =
    completionTotals === null
      ? '…'
      : completionTotals.planned === 0
        ? en.stats.tiles.none
        : en.home.questProgress.ratio(completionTotals.done, completionTotals.planned);
  const activeValue = sparks.activeCount.count === null ? '…' : String(sparks.activeCount.count);
  const streakValue =
    sparks.streak.days === null ? '…' : en.stats.habits.cards.streakDays(sparks.streak.days);

  return (
    <View style={styles.stack}>
      <View style={styles.summaryMetrics}>
        <StatsSummaryMetricCard
          label={en.stats.habits.cards.completions}
          value={completionsValue}
          spark={sparks.completion.metric}
          sparkStatus={sparks.completion.status}
          connectGaps
          hint={en.stats.habits.cards.completionsInfo}
        />
        <StatsSummaryMetricCard
          label={en.stats.habits.cards.activeHabits}
          value={activeValue}
          spark={sparks.activeCount.metric}
          sparkStatus={sparks.activeCount.status}
          hint={en.stats.habits.cards.activeInfo}
        />
        <StatsSummaryMetricCard
          label={en.stats.habits.cards.currentStreak}
          value={streakValue}
          spark={sparks.streak.metric}
          sparkStatus={sparks.streak.status}
          hint={en.stats.habits.cards.streakInfo}
        />
      </View>
      <Panel variant="cell" style={styles.cell}>
        <View style={styles.chartHead}>
          <View style={styles.chartTitle}>
            <Text style={copy.title} accessibilityRole="header">
              {en.stats.habits.title}
            </Text>
            <Text style={copy.caption}>{en.stats.habits.subtitle(periodLabel)}</Text>
          </View>
          <View style={copy.toggle} accessibilityRole="tablist" accessibilityLabel={en.stats.habits.view.a11y}>
            <ChartToggle
              icon="view-grid-outline"
              label={en.stats.habits.view.grid}
              selected={chart === 'grid'}
              onPress={() => onChart('grid')}
            />
            <ChartToggle
              icon="chart-bar"
              label={en.stats.habits.view.chart}
              selected={chart === 'histogram'}
              onPress={() => onChart('histogram')}
            />
          </View>
        </View>
        {chart === 'histogram' && dayCounts && habitViews && habitViews.length > 0 ? (
          <HabitStackChart days={dayCounts} today={today} />
        ) : null}
        {habitViews === undefined ? (
          <Text style={copy.caption}>{en.stats.loading}</Text>
        ) : habitViews.length === 0 ? (
          <Text style={copy.empty}>{en.stats.habits.empty}</Text>
        ) : (
          habitViews.map((habitView, index) => (
            <View key={habitView.habit.id} style={index > 0 || chart === 'histogram' ? copy.habitDivided : undefined}>
              <HabitRegularityCard
                view={habitView}
                today={today}
                layout="rows"
                showGrid={chart === 'grid'}
                onPress={() =>
                  router.push({
                    pathname: '/quest/habit/[id]/data',
                    params: { id: habitView.habit.id, date: selected, period: range.period },
                  })
                }
              />
            </View>
          ))
        )}
      </Panel>
    </View>
  );
}

function PomodoroMode({
  today,
  range,
  view,
  chart,
  periodLabel,
  onChart,
}: {
  today: LocalDate;
  range: PeriodRange;
  view: StatsView | undefined;
  chart: StatsChartView;
  periodLabel: string;
  onChart: (chart: StatsChartView) => void;
}) {
  const router = useRouter();
  const copy = useStatsCopy();
  const sparks = usePomodoroSparklines(range, today);
  const lastSession = useSessionHistory(1, 'all')?.items[0];
  const heatmap = useHeatmap(today);

  const focusValue = view === undefined ? '…' : formatDuration(view.kpis.focusSec);
  const sessionsValue = view === undefined ? '…' : String(view.kpis.sessionCount);
  const averageValue =
    view === undefined
      ? '…'
      : view.kpis.avgSessionSec === null
        ? en.stats.tiles.none
        : formatDuration(view.kpis.avgSessionSec);

  return (
    <View style={styles.stack}>
      <View style={styles.summaryMetrics}>
        <StatsSummaryMetricCard
          label={en.stats.tiles.total}
          value={focusValue}
          spark={sparks.focus.metric}
          sparkStatus={sparks.focus.status}
          hint={en.stats.summary.focusInfo}
        />
        <StatsSummaryMetricCard
          label={en.stats.tiles.sessions}
          value={sessionsValue}
          spark={sparks.sessions.metric}
          sparkStatus={sparks.sessions.status}
          hint={en.stats.summary.pomodoro.sessionsInfo}
        />
        <StatsSummaryMetricCard
          label={en.stats.tiles.average}
          value={averageValue}
          spark={sparks.average.metric}
          sparkStatus={sparks.average.status}
          hint={en.stats.summary.pomodoro.averageInfo}
        />
      </View>
      {/* Figures first, then the focus-only radar (Summary shows Discipline, which covers every commitment). */}
      <StatsFormSection today={today} range={range} periodLabel={periodLabel} />

      <Panel variant="cell" style={styles.cell}>
        <View style={styles.chartHead}>
          <View style={styles.chartTitle}>
            <Text style={copy.title} accessibilityRole="header">
              {chart === 'histogram' ? en.stats.histogram.title : en.stats.heatmap.title}
            </Text>
            {chart === 'grid' ? (
              <Text style={copy.caption}>{en.stats.heatmap.subtitle(PRODUCT.stats.heatmapWeeks)}</Text>
            ) : null}
          </View>
          <View style={copy.toggle} accessibilityRole="tablist" accessibilityLabel={en.stats.chart.a11y}>
            <ChartToggle
              icon="chart-bar"
              label={en.stats.chart.histogram}
              selected={chart === 'histogram'}
              onPress={() => onChart('histogram')}
            />
            <ChartToggle
              icon="view-grid-outline"
              label={en.stats.chart.grid}
              selected={chart === 'grid'}
              onPress={() => onChart('grid')}
            />
          </View>
        </View>
        {chart === 'histogram' ? (
          view === undefined ? (
            <Text style={copy.caption}>{en.stats.loading}</Text>
          ) : (
            <>
              <BarChart bars={view.bars} today={today} />
              {hasAnyFocus(view.bars) ? null : <Text style={copy.empty}>{en.stats.histogram.empty}</Text>}
            </>
          )
        ) : heatmap ? (
          <Heatmap grid={heatmap} />
        ) : (
          <Text style={copy.caption}>{en.stats.loading}</Text>
        )}
      </Panel>

      <StatsDomainSection categories={view?.categories} periodLabel={periodLabel} />

      <Panel variant="cell" style={styles.cell}>
        {lastSession ? (
          <LastSessionCard
            item={lastSession}
            onPress={() => router.push({ pathname: '/session/[id]/edit', params: { id: lastSession.id } })}
          />
        ) : (
          <Text style={copy.empty}>{en.stats.last.none}</Text>
        )}
      </Panel>

      <View style={styles.actions}>
        <Button label={en.stats.history.open} variant="ghost" onPress={() => router.push('/sessions')} />
        <Button label={en.stats.add} onPress={() => router.push('/session/new')} />
      </View>
    </View>
  );
}

function useStatsCopy() {
  const { colors } = useTheme();
  return {
    title: { ...type.h2, color: colors.text },
    caption: { ...type.caption, color: colors.textMuted },
    empty: { ...type.body, color: colors.textMuted },
    habitDivided: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: space.md },
    toggle: {
      flexDirection: 'row' as const,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.cellBorder,
      overflow: 'hidden' as const,
    },
  };
}

function ChartToggle({
  icon,
  label,
  selected,
  onPress,
}: {
  icon: 'chart-bar' | 'view-grid-outline';
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors: theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.toggleButton, selected && { backgroundColor: theme.actionMuted }]}
      accessibilityRole="tab"
      accessibilityLabel={label}
      aria-selected={selected}
    >
      <MaterialCommunityIcons name={icon} size={18} color={selected ? theme.text : theme.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
  summaryMetrics: { flexDirection: 'row', alignItems: 'stretch', gap: space.sm },
  cell: { gap: space.sm },
  chartHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.sm },
  chartTitle: { flex: 1, gap: 2 },
  toggleButton: { width: 36, height: 32, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: space.sm },
});
