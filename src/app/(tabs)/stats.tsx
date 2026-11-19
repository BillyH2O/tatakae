import { useRouter, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import {
  parseHabitChart,
  parsePeriod,
  parseStatsChart,
  parseStatsMode,
  periodRange,
  shiftSelected,
  type StatsChartView,
  type StatsPeriod,
  type StatsViewMode,
} from '../../domain/stats';
import { asLocalDate } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { useStatsView } from '../../hooks/useStats';
import { useToday } from '../../hooks/useToday';
import { en, formatDayLong, formatMonthYear, formatWeekRange } from '../../i18n/en';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { StatsModeContent } from '../../ui/components/StatsModeContent';
import { StatsPeriodNav, StatsToolbar } from '../../ui/components/StatsToolbar';
import { TabScene } from '../../ui/components/TabScene';
import { space } from '../../ui/theme/tokens';

const DATE_PARAM = /^\d{4}-\d{2}-\d{2}$/;

function asDate(value: string | undefined, fallback: LocalDate): LocalDate {
  return value && DATE_PARAM.test(value) ? asLocalDate(value) : fallback;
}

function labelForPeriod(period: StatsPeriod, selected: LocalDate, from: LocalDate, to: LocalDate): string {
  if (period === 'day') return formatDayLong(selected);
  if (period === 'month') return formatMonthYear(from);
  return formatWeekRange(from, to);
}

/** Statistics: toolbar, then the mode. No wrapping card. */
export default function StatsScreen() {
  const router = useRouter();
  const today = useToday();
  const params = useLocalSearchParams<{ mode?: string; date?: string; period?: string; chart?: string; habitChart?: string }>();
  const mode = parseStatsMode(params.mode);
  const chart = parseStatsChart(params.chart);
  const habitChart = parseHabitChart(params.habitChart);
  const selected = asDate(params.date, today);
  const period = parsePeriod(params.period);
  const range = periodRange(period, selected);
  const view = useStatsView(range, today, 'all');
  const periodLabel = labelForPeriod(period, selected, range.from, range.to);

  const setParams = (patch: {
    mode?: StatsViewMode;
    date?: LocalDate;
    period?: StatsPeriod;
    chart?: StatsChartView;
    habitChart?: StatsChartView;
  }) => {
    router.setParams({
      mode: patch.mode ?? mode,
      date: patch.date ?? selected,
      period: patch.period ?? period,
      chart: patch.chart ?? chart,
      habitChart: patch.habitChart ?? habitChart,
    });
  };

  return (
    <TabScene>
      <ScrollView contentContainerStyle={styles.content}>
        {/* The period applies to the whole page, so it sits in the header beside the title. */}
        <FeatureScreenHeader
          title={en.stats.title}
          trailing={
            <StatsPeriodNav
              inHeader
              period={period}
              selected={selected}
              today={today}
              onPeriod={(next) => setParams({ period: next, date: selected })}
              onShift={(delta) => setParams({ date: shiftSelected(period, selected, delta, today) })}
              onGoToToday={() => setParams({ date: today })}
            />
          }
        />
        <StatsToolbar
          mode={mode}
          period={period}
          selected={selected}
          today={today}
          periodInHeader
          onMode={(next) => setParams({ mode: next })}
          onPeriod={(next) => setParams({ period: next, date: selected })}
          onShift={(delta) => setParams({ date: shiftSelected(period, selected, delta, today) })}
          onGoToToday={() => setParams({ date: today })}
        />

        <StatsModeContent
          mode={mode}
          selected={selected}
          today={today}
          range={range}
          view={view}
          chart={chart}
          periodLabel={periodLabel}
          onChart={(next) => setParams({ chart: next })}
          habitChart={habitChart}
          onHabitChart={(next) => setParams({ habitChart: next })}
          onMode={(next) => setParams({ mode: next })}
        />
      </ScrollView>
    </TabScene>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.md, gap: space.md },
});
