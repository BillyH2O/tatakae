import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../../config/product';
import { habitRegularity, habitRegularityGrid } from '../../../../domain/habits';
import { parsePeriod, periodRange, shiftSelected, type StatsPeriod } from '../../../../domain/stats';
import { asLocalDate } from '../../../../domain/time/localDate';
import type { HabitOccurrence, LocalDate } from '../../../../domain/types';
import { useHabitMetrics } from '../../../../hooks/useHabitsSparklines';
import { useQuery } from '../../../../hooks/useQuery';
import { useToday } from '../../../../hooks/useToday';
import { en } from '../../../../i18n/en';
import { getHabit, listOccurrencesForHabit } from '../../../../services/questService';
import { HabitHeatmap } from '../../../../ui/components/HabitHeatmap';
import { ListGroup } from '../../../../ui/components/ListRow';
import { QuestDetailHeader } from '../../../../ui/components/QuestDetailHeader';
import { SettingsSection } from '../../../../ui/components/SettingsSection';
import { StatsSummaryMetricCard } from '../../../../ui/components/StatsSummaryMetricCard';
import { StatsToolbar } from '../../../../ui/components/StatsToolbar';
import { QuestNotFound } from '../../../../ui/components/QuestNotFound';
import { useTheme } from '../../../../ui/theme/ThemeProvider';
import { space, type } from '../../../../ui/theme/tokens';

const DATE_PARAM = /^\d{4}-\d{2}-\d{2}$/;
const NO_OCCURRENCES: readonly HabitOccurrence[] = [];

function asDate(value: string | undefined, fallback: LocalDate): LocalDate {
  return value && DATE_PARAM.test(value) ? asLocalDate(value) : fallback;
}

function oneParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function HabitDataScreen() {
  const params = useLocalSearchParams<{ id: string; date?: string; period?: string }>();
  const id = oneParam(params.id);
  const router = useRouter();
  const today = useToday();
  const { colors: theme } = useTheme();
  const selected = asDate(oneParam(params.date), today);
  const period = parsePeriod(oneParam(params.period));
  const range = periodRange(period, selected);
  const { data, loading } = useQuery(['quests'], async (conn) => {
    const habit = id ? await getHabit(conn, id) : null;
    const occurrences = id ? await listOccurrencesForHabit(conn, id) : [];
    return { habit, occurrences };
  });

  const habit = data?.habit ?? null;
  const occurrences = data?.occurrences ?? NO_OCCURRENCES;
  const metrics = useHabitMetrics(habit, occurrences, range, today);
  const regularity = useMemo(() => {
    if (!habit) return null;
    const grid = habitRegularityGrid(habit, occurrences, today, PRODUCT.stats.heatmapWeeks);
    return { grid, stats: habitRegularity(grid) };
  }, [habit, occurrences, today]);

  const setPeriod = (patch: { date?: LocalDate; period?: StatsPeriod }) => {
    router.setParams({
      date: patch.date ?? selected,
      period: patch.period ?? period,
    });
  };

  if (!habit || !regularity) return <QuestNotFound loading={loading} />;

  const { grid, stats } = regularity;
  const summary =
    stats.planned === 0
      ? en.quests.habitStats.none
      : [
          en.quests.habitStats.rate(stats.ratePercent ?? 0),
          en.quests.habitStats.streak(stats.currentStreak),
          en.quests.habitStats.best(stats.bestStreak),
        ].join(' · ');

  const completionTotals = metrics.completion.totals;
  const completionsValue =
    completionTotals === null
      ? '…'
      : completionTotals.planned === 0
        ? en.stats.tiles.none
        : en.home.questProgress.ratio(completionTotals.done, completionTotals.planned);
  const bestValue = metrics.bestStreak.days === null ? '…' : en.stats.habits.cards.streakDays(metrics.bestStreak.days);
  const streakValue = metrics.streak.days === null ? '…' : en.stats.habits.cards.streakDays(metrics.streak.days);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <QuestDetailHeader title={habit.title} subtitle={en.quests.detail.data} editing={false} onCancel={() => undefined} />
      <StatsToolbar
        mode="habits"
        showModes={false}
        period={period}
        selected={selected}
        today={today}
        onMode={() => undefined}
        onPeriod={(next) => setPeriod({ period: next })}
        onShift={(delta) => setPeriod({ date: shiftSelected(period, selected, delta, today) })}
        onGoToToday={() => setPeriod({ date: today })}
      />
      <View style={styles.metrics}>
        <StatsSummaryMetricCard
          label={en.stats.habits.cards.completions}
          value={completionsValue}
          spark={metrics.completion.metric}
          sparkStatus={metrics.completion.status}
          connectGaps
          hint={en.stats.habits.one.completionsInfo}
        />
        <StatsSummaryMetricCard
          label={en.stats.habits.one.bestStreak}
          value={bestValue}
          spark={metrics.bestStreak.metric}
          sparkStatus={metrics.bestStreak.status}
          hint={en.stats.habits.one.bestInfo}
        />
        <StatsSummaryMetricCard
          label={en.stats.habits.cards.currentStreak}
          value={streakValue}
          spark={metrics.streak.metric}
          sparkStatus={metrics.streak.status}
          hint={en.stats.habits.one.streakInfo}
        />
      </View>
      <SettingsSection title={en.quests.regularityTitle}>
        <ListGroup>
          <View style={styles.cell}>
            <Text style={[styles.meta, { color: theme.textMuted }]}>{en.stats.habits.lastWeeks(PRODUCT.stats.heatmapWeeks)}</Text>
            <Text style={[styles.summary, { color: habit.color }]}>{summary}</Text>
            <HabitHeatmap
              grid={grid}
              color={habit.color}
              today={today}
              accessibilityLabel={en.stats.habits.a11y(habit.title, stats.done, stats.planned)}
            />
          </View>
        </ListGroup>
      </SettingsSection>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: space.lg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  metrics: { flexDirection: 'row', alignItems: 'stretch', gap: space.sm },
  meta: { ...type.caption },
  cell: { gap: space.sm, padding: space.md },
  summary: { ...type.label, fontWeight: '700' },
  body: { ...type.body },
});
