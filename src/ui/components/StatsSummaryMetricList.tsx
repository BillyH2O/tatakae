import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MetricSpark, Trend } from '../../domain/sparkline';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { border, rpgFont, space, type } from '../theme/tokens';
import type { IconName } from './HabitBadge';
import { Panel } from './Panel';
import { trendColor } from './StatsSummaryMetricCard';

export interface SummaryMetric {
  key: string;
  icon: IconName;
  label: string;
  /** Main figure, always white. */
  value: string;
  /** Change vs the previous period comes from here; null when there is none to compare. */
  spark: MetricSpark | null;
  /** Hides the change figure (metrics with no history, like screen time). */
  showChange?: boolean;
  /** Short muted line in place of the change. */
  note?: string;
  hint: string;
  /** Opens the feature's own statistics. */
  onPress?: () => void;
}

/** Summary KPIs as one compact list: a row per metric, figure and change on the right. */
export function StatsSummaryMetricList({ metrics }: { metrics: readonly SummaryMetric[] }) {
  return (
    <Panel variant="cell" style={styles.panel}>
      {metrics.map((metric, index) => (
        <MetricRow key={metric.key} metric={metric} separated={index > 0} />
      ))}
    </Panel>
  );
}

function MetricRow({ metric, separated }: { metric: SummaryMetric; separated: boolean }) {
  const { colors } = useTheme();
  const { spark, showChange = true, note, onPress } = metric;
  const trend: Trend = spark?.trend ?? 'unknown';
  const color = trendColor(trend, colors);
  const change = showChange && spark ? spark.changePercent : undefined;
  const rounded = change === undefined || change === null ? null : Math.round(change);
  const changeText = rounded === null ? null : en.home.focusWeek.percent(rounded);

  const parts: string[] = [];
  if (showChange && spark) {
    parts.push(changeText === null ? en.stats.summary.noBaselineA11y : en.stats.summary.changeA11y(changeText));
    if (trend !== 'unknown') parts.push(en.stats.summary.trendA11y[trend]);
  }
  if (note) parts.push(note);
  const a11y = en.stats.summary.metricA11y(metric.label, metric.value, parts);

  const side =
    change !== undefined && rounded !== null ? (
      <View style={styles.change}>
        {rounded !== 0 ? (
          <MaterialCommunityIcons name={rounded > 0 ? 'arrow-up' : 'arrow-down'} size={11} color={color} />
        ) : null}
        <Text style={[styles.sideText, { color }]} numberOfLines={1}>
          {changeText}
        </Text>
      </View>
    ) : note ? (
      <Text style={[styles.sideText, { color: colors.textFaint }]} numberOfLines={1}>
        {note}
      </Text>
    ) : null;

  const body = (
    <View style={[styles.row, separated && [styles.separated, { borderTopColor: colors.cellBorder }]]}>
      <MaterialCommunityIcons name={metric.icon} size={18} color={colors.secondary} />
      <Text style={[styles.label, { color: colors.textMuted }]} numberOfLines={1}>
        {metric.label}
      </Text>
      <View style={styles.figures}>
        <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>
          {metric.value}
        </Text>
        {side}
      </View>
      <View style={styles.chevron}>
        {onPress ? <MaterialCommunityIcons name="chevron-right" size={16} color={colors.textMuted} /> : null}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => pressed && styles.pressed}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        accessibilityHint={metric.hint}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View accessible accessibilityLabel={a11y} accessibilityHint={metric.hint}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingVertical: 0, paddingHorizontal: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  separated: { borderTopWidth: border.thin },
  label: { ...type.caption, fontFamily: rpgFont.hud, flex: 1 },
  figures: { alignItems: 'flex-end', maxWidth: '55%' },
  value: { fontFamily: rpgFont.hudMedium, fontSize: 15, lineHeight: 19, fontWeight: '700' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  sideText: { fontSize: 11, lineHeight: 14, fontFamily: rpgFont.hud },
  chevron: { width: 16, alignItems: 'center' },
  pressed: { opacity: 0.7 },
});
