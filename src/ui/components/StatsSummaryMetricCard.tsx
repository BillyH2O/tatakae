import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import type { MetricSpark, Trend } from '../../domain/sparkline';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type, type ThemeColors } from '../theme/tokens';
import { Panel } from './Panel';
import { ProgressBar } from './ProgressBar';
import { Sparkline, type SparklineStatus } from './sparkline/Sparkline';

const SPARK_HEIGHT = 44;

const NO_VALUES: readonly (number | null)[] = [];

/** Performance color: green = improving, red = declining, blue = stable or nothing to compare with. */
export function trendColor(trend: Trend, paint: ThemeColors): string {
  if (trend === 'improving') return paint.trend.improving;
  if (trend === 'declining') return paint.trend.declining;
  return paint.trend.stable;
}

interface Props {
  label: string;
  /** Main figure, always white. */
  value: string;
  /** Curve and trend; null while loading, on error, or when the metric has no source. */
  spark: MetricSpark | null;
  sparkStatus: SparklineStatus;
  /** Shows the change figure (hidden for metrics with no history, like screen time). */
  showChange?: boolean;
  /** Join points across days with nothing to measure (quests). */
  connectGaps?: boolean;
  /** What the figure and the curve mean, read by screen readers. */
  hint: string;
  /** Short line under the figure when there is no change to show. */
  note?: string;
  /** Progress (0–1) drawn as a bar in place of the curve; null keeps the bar empty while loading. */
  meter?: number | null;
  /** Opens the feature's own statistics. */
  onPress?: () => void;
}

function chartNote(spark: MetricSpark | null, status: SparklineStatus): string | null {
  const notes = en.stats.summary.chartA11y;
  if (status !== 'ready') return notes[status];
  if (!spark || !spark.hasData) return notes.empty;
  if (spark.values.filter((value) => value !== null).length === 1) return notes.single;
  return spark.partial ? notes.partial : null;
}

/**
 * Summary KPI cell, sized to sit three to a row: label, white figure, change vs the previous
 * period, then the performance sparkline (or a progress bar) across the full width of the cell.
 * With `onPress`, the cell opens the feature's own statistics.
 */
export function StatsSummaryMetricCard({
  label,
  value,
  spark,
  sparkStatus,
  showChange = true,
  connectGaps = false,
  hint,
  note,
  meter,
  onPress,
}: Props) {
  const { colors } = useTheme();
  const [sparkWidth, setSparkWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.floor(event.nativeEvent.layout.width);
    setSparkWidth((current) => (current === next ? current : next));
  };

  const trend: Trend = spark?.trend ?? 'unknown';
  const color = trendColor(trend, colors);
  const values = spark?.values ?? NO_VALUES;
  const change = showChange && spark ? spark.changePercent : undefined;
  const rounded = change === undefined || change === null ? null : Math.round(change);
  const changeText = rounded === null ? null : en.home.focusWeek.percent(rounded);

  const a11y = useMemo(() => {
    const parts: string[] = [];
    if (showChange && spark) {
      parts.push(
        changeText === null ? en.stats.summary.noBaselineA11y : en.stats.summary.changeA11y(changeText),
      );
      if (trend !== 'unknown') parts.push(en.stats.summary.trendA11y[trend]);
    }
    if (note) parts.push(note);
    const chart = meter === undefined ? chartNote(spark, sparkStatus) : null;
    if (chart) parts.push(chart);
    return en.stats.summary.metricA11y(label, value, parts);
  }, [label, value, spark, sparkStatus, showChange, changeText, trend, note, meter]);

  const body = (
    <Panel variant="cell" style={styles.cell}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: colors.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
        {onPress ? <MaterialCommunityIcons name="chevron-right" size={14} color={colors.textMuted} /> : null}
      </View>
      <Text style={[styles.value, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
        {value}
      </Text>
      <View style={styles.trend}>
        {change !== undefined ? (
          <>
            {rounded !== null && rounded !== 0 ? (
              <MaterialCommunityIcons name={rounded > 0 ? 'arrow-up' : 'arrow-down'} size={12} color={color} />
            ) : null}
            <Text
              style={[styles.trendText, { color: rounded === null ? colors.textMuted : color }]}
              numberOfLines={1}
            >
              {changeText ?? en.home.focusWeek.noBaseline}
            </Text>
          </>
        ) : note ? (
          <Text style={[styles.trendText, { color: colors.textMuted }]} numberOfLines={1}>
            {note}
          </Text>
        ) : null}
      </View>
      <View style={[styles.chart, meter !== undefined && styles.meter]} onLayout={onLayout}>
        {meter !== undefined ? (
          <ProgressBar progress={meter ?? 0} height={6} color={colors.trend.stable} />
        ) : sparkWidth > 0 ? (
          <Sparkline
            values={values}
            color={color}
            status={sparkStatus}
            width={sparkWidth}
            height={SPARK_HEIGHT}
            connectGaps={connectGaps}
          />
        ) : null}
      </View>
    </Panel>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.slot, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        accessibilityHint={hint}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View style={styles.slot} accessible accessibilityLabel={a11y} accessibilityHint={hint}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  cell: { flex: 1, padding: space.sm, gap: 2 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  label: { ...type.caption, fontFamily: rpgFont.hud, flexShrink: 1 },
  value: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    fontFamily: rpgFont.hudMedium,
    fontVariant: ['tabular-nums'],
  },
  trend: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 16 },
  trendText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    fontFamily: rpgFont.hudMedium,
    fontVariant: ['tabular-nums'],
  },
  chart: { height: SPARK_HEIGHT, marginTop: space.xs },
  meter: { justifyContent: 'flex-end', paddingBottom: space.xs },
});
