import { StyleSheet, Text, View } from 'react-native';

import type { ScoreBucket } from '../../domain/scores';
import type { HeatmapCell } from '../../domain/stats';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, space, type } from '../theme/tokens';

const WEEKDAY_ROWS = ['M', '', 'W', '', 'F', '', ''] as const;

/** One blue, four intensities (score bucket); the exact day scores live on the Home calendar. */
const RAMP_ORDER: readonly ScoreBucket[] = ['low', 'mid', 'good', 'full'];

function rampFor(action: string, cyan: string): Record<ScoreBucket, string> {
  return {
    low: withAlpha(action, 0.28),
    mid: withAlpha(action, 0.5),
    good: withAlpha(action, 0.78),
    full: cyan,
  };
}

function fillOf(cell: HeatmapCell, ramp: Record<ScoreBucket, string>, divider: string): string {
  if (cell.bucket) return ramp[cell.bucket];
  if (cell.state.kind === 'rest' || cell.state.kind === 'noGoal') return divider;
  return 'transparent';
}

/**
 * Regularity grid: one column per week (Monday on top), brighter = closer to the daily goal.
 * Announced once as a summary for screen readers; the legend reads "Less … More".
 */
export function Heatmap({ grid }: { grid: readonly (readonly HeatmapCell[])[] }) {
  const { colors: theme } = useTheme();
  const ramp = rampFor(theme.action, theme.figure);
  const cells = grid.flat();
  const scored = cells.filter((cell) => cell.bucket !== null);
  const reached = scored.filter((cell) => cell.bucket === 'full').length;

  return (
    <View style={styles.root}>
      <View style={styles.grid} accessible accessibilityLabel={en.stats.heatmap.a11y(grid.length, scored.length, reached)}>
        <View style={styles.weekdays}>
          {WEEKDAY_ROWS.map((label, index) => (
            <Text key={index} style={[styles.weekday, { color: theme.textFaint }]} maxFontSizeMultiplier={1.1}>
              {label}
            </Text>
          ))}
        </View>
        {grid.map((week, weekIndex) => (
          <View key={week[0]?.date ?? weekIndex} style={styles.week}>
            {week.map((cell) => (
              <View
                key={cell.date}
                style={[
                  styles.cell,
                  { backgroundColor: fillOf(cell, ramp, theme.divider) },
                  cell.state.kind === 'future' && { borderWidth: border.hairline, borderColor: theme.divider },
                  cell.state.kind === 'today' && { borderWidth: 1, borderColor: theme.text },
                ]}
              />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: theme.textMuted }]}>{en.stats.heatmap.less}</Text>
        {RAMP_ORDER.map((bucket) => (
          <View key={bucket} style={[styles.swatch, { backgroundColor: ramp[bucket] }]} />
        ))}
        <Text style={[styles.legendText, { color: theme.textMuted }]}>{en.stats.heatmap.more}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  grid: { flexDirection: 'row', gap: 3 },
  weekdays: { gap: 3, width: 12 },
  weekday: { flex: 1, ...type.caption, fontSize: 9, lineHeight: 12 },
  week: { flex: 1, gap: 3 },
  cell: { aspectRatio: 1, borderRadius: 3 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.xs },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  legendText: { ...type.caption, fontSize: 11 },
});
