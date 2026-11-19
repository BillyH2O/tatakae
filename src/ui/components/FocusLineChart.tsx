import { type Href, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CurveType, LineChart as GiftedLineChart, type lineDataItem } from 'react-native-gifted-charts';

import type { HistogramBar } from '../../domain/stats';
import { en, formatDayLong, formatDuration } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { colors, radius, type } from '../theme/tokens';

const SEC_PER_MIN = 60;
const LINE = colors.score.full;
const COMPACT_PLOT = 58;

function a11yOf(bar: HistogramBar): string {
  const day = formatDayLong(bar.date);
  if (bar.focusSec === null) return en.stats.histogram.futureA11y(day);
  return en.stats.histogram.barA11y(day, formatDuration(bar.focusSec), null);
}

function percentLabel(changePercent: number | null, spaced: boolean): string {
  if (changePercent === null) return en.home.focusWeek.noBaseline;
  return spaced ? en.home.focusWeek.percentSpaced(changePercent) : en.home.focusWeek.percent(changePercent);
}

function percentColor(changePercent: number | null): string {
  if (changePercent === null) return colors.textMuted;
  if (changePercent > 0) return LINE;
  if (changePercent < 0) return colors.score.low;
  return colors.text;
}

interface Props {
  bars: readonly HistogramBar[];
  changePercent: number | null;
  /** `compact` = vertical sparkline card beside the radar. */
  variant?: 'full' | 'compact';
  /** When true, compact card links to Stats (hidden on the Stats screen). */
  showStatsLink?: boolean;
}

function FocusSparkCard({
  bars,
  changePercent,
  showStatsLink,
}: Pick<Props, 'bars' | 'changePercent' | 'showStatsLink'>) {
  const router = useRouter();
  const [chartWidth, setChartWidth] = useState(0);
  const values = bars.map((bar) => (bar.focusSec ?? 0) / SEC_PER_MIN);
  const peak = Math.max(1, ...values);
  const spacing = bars.length > 1 && chartWidth > 0 ? chartWidth / (bars.length - 1) : 0;
  const headline = percentLabel(changePercent, true);

  const data: lineDataItem[] = bars.map((bar) => ({
    value: (bar.focusSec ?? 0) / SEC_PER_MIN,
    dataPointColor: LINE,
    dataPointRadius: 3,
  }));

  const a11y = en.home.focusWeek.changeA11y(headline, bars.map(a11yOf).join('. '));
  const shell = (
    <>
      {showStatsLink ? (
        <MaterialCommunityIcons
          name="chevron-right"
          size={18}
          color={colors.textMuted}
          style={styles.sparkChevron}
        />
      ) : null}
      <View style={styles.sparkChart} onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}>
        {chartWidth > 0 ? (
          <GiftedLineChart
            data={data}
            width={chartWidth}
            height={COMPACT_PLOT}
            spacing={spacing}
            initialSpacing={0}
            endSpacing={0}
            disableScroll
            isAnimated={false}
            curved
            curveType={CurveType.QUADRATIC}
            thickness={2}
            color={LINE}
            hideDataPoints={false}
            dataPointsColor={LINE}
            areaChart
            startFillColor={LINE}
            endFillColor={LINE}
            startOpacity={0.32}
            endOpacity={0}
            maxValue={peak * 1.15}
            noOfSections={2}
            hideYAxisText
            yAxisLabelWidth={0}
            yAxisThickness={0}
            xAxisThickness={0}
            hideRules
          />
        ) : (
          <View style={{ height: COMPACT_PLOT }} />
        )}
      </View>
      <Text style={[styles.sparkPercent, { color: percentColor(changePercent) }]}>{headline}</Text>
      <Text style={styles.sparkTitle}>{en.home.focusWeek.title}</Text>
      <Text style={styles.sparkSub}>{en.home.focusWeek.comparison}</Text>
    </>
  );

  if (showStatsLink) {
    return (
      <Pressable
        style={styles.sparkCard}
        onPress={() => router.push('/stats' as Href)}
        accessibilityRole="button"
        accessibilityLabel={a11y}
      >
        {shell}
      </Pressable>
    );
  }

  return (
    <View style={styles.sparkCard} accessible accessibilityLabel={a11y}>
      {shell}
    </View>
  );
}

function FocusLineChartFull({ bars, changePercent }: Pick<Props, 'bars' | 'changePercent'>) {
  const { colors: theme } = useTheme();
  const [chartWidth, setChartWidth] = useState(0);
  const values = bars.map((bar) => (bar.focusSec ?? 0) / SEC_PER_MIN);
  const peak = Math.max(1, ...values);
  const spacing = bars.length > 1 && chartWidth > 0 ? chartWidth / (bars.length - 1) : 0;
  const headline = percentLabel(changePercent, false);

  const data: lineDataItem[] = bars.map((bar) => ({
    value: (bar.focusSec ?? 0) / SEC_PER_MIN,
    dataPointColor: LINE,
    dataPointRadius: 4,
  }));

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={en.home.focusWeek.changeA11y(headline, bars.map(a11yOf).join('. '))}
    >
      <View style={[styles.metrics, { minWidth: 118 }]}>
        <Text style={styles.kicker}>{en.home.focusWeek.title}</Text>
        <Text style={[styles.percentFull, { color: percentColor(changePercent) }]}>{headline}</Text>
        <Text style={styles.sub}>{en.home.focusWeek.comparison}</Text>
      </View>

      <View style={styles.chartSlot} onLayout={(event) => setChartWidth(event.nativeEvent.layout.width)}>
        {chartWidth > 0 ? (
          <GiftedLineChart
            data={data}
            width={chartWidth}
            height={88}
            spacing={spacing}
            initialSpacing={4}
            endSpacing={4}
            disableScroll
            isAnimated={false}
            curved
            curveType={CurveType.QUADRATIC}
            thickness={2.5}
            color={LINE}
            hideDataPoints={false}
            dataPointsColor={LINE}
            areaChart
            startFillColor={LINE}
            endFillColor={LINE}
            startOpacity={0.38}
            endOpacity={0.02}
            maxValue={peak * 1.12}
            noOfSections={3}
            hideYAxisText
            yAxisLabelWidth={0}
            yAxisThickness={0}
            xAxisThickness={0}
            hideRules
            showVerticalLines
            verticalLinesColor={withAlpha(theme.actionBright, 0.12)}
            verticalLinesThickness={1}
            verticalLinesUptoDataPoint
          />
        ) : (
          <View style={{ height: 88 }} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sparkCard: {
    flex: 1,
    minWidth: 118,
    maxWidth: 148,
    alignSelf: 'stretch',
    backgroundColor: withAlpha(colors.night, 0.92),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.cellBorder,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 4,
  },
  sparkChevron: { position: 'absolute', top: 8, right: 8, zIndex: 1 },
  sparkChart: { width: '100%', marginTop: 2, marginBottom: 2 },
  sparkPercent: { fontSize: 22, lineHeight: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sparkTitle: { ...type.caption, color: colors.text, fontWeight: '600', fontSize: 13 },
  sparkSub: { ...type.caption, color: colors.textMuted, fontSize: 11, lineHeight: 14 },
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
    paddingVertical: 4,
  },
  metrics: {
    flexShrink: 0,
    justifyContent: 'center',
    gap: 2,
    paddingRight: 8,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.cellBorder,
  },
  kicker: { ...type.caption, color: colors.text, fontWeight: '600' },
  percentFull: { fontSize: 28, lineHeight: 32, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sub: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  chartSlot: { flex: 1, minWidth: 0, justifyContent: 'center' },
});

/** Focus trend: sparkline card (compact) or horizontal summary + chart (full). */
export function FocusLineChart({ bars, changePercent, variant = 'full', showStatsLink = true }: Props) {
  if (variant === 'compact') {
    return <FocusSparkCard bars={bars} changePercent={changePercent} showStatsLink={showStatsLink} />;
  }
  return <FocusLineChartFull bars={bars} changePercent={changePercent} />;
}
