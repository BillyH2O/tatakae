import { StyleSheet, Text, View } from 'react-native';

import type { CategoryBar } from '../../domain/totals';
import { en, formatDuration } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

function nameOf(bar: CategoryBar): string {
  if (!bar.category) return en.home.categories.uncategorized;
  return bar.category.archivedAt === null
    ? bar.category.name
    : `${bar.category.name} (${en.home.categories.archived})`;
}

/**
 * Name and duration on one line, one bar below on a common scale (the biggest category is full),
 * each in its category's own color; "Uncategorized" stays muted.
 */
export function CategoryBars({ bars }: { bars: readonly CategoryBar[] }) {
  const { colors: theme } = useTheme();
  return (
    <DurationBars
      rows={bars.map((bar) => ({
        key: bar.category?.id ?? 'uncategorized',
        name: nameOf(bar),
        sec: bar.focusedSec,
        ratio: bar.ratio,
        color: bar.category?.color ?? theme.textMuted,
      }))}
    />
  );
}

export interface DurationRow {
  key: string;
  name: string;
  sec: number;
  /** 0..1 on a common scale: the biggest row is 1. */
  ratio: number;
  /** Bar and dot color; the theme's bar color when absent. */
  color?: string;
}

/** The bars of `CategoryBars` for any named durations (blocking by source, for instance). */
export function DurationBars({ rows }: { rows: readonly DurationRow[] }) {
  const { colors: theme } = useTheme();
  return (
    <View style={styles.list}>
      {rows.map((bar) => {
        const duration = formatDuration(bar.sec);
        return (
          <View
            key={bar.key}
            style={styles.row}
            accessible
            accessibilityLabel={en.home.categories.rowA11y(bar.name, duration)}
          >
            <View style={styles.line}>
              {bar.color ? <View style={[styles.dot, { backgroundColor: bar.color }]} /> : null}
              <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
                {bar.name}
              </Text>
              <Text style={[styles.duration, { color: theme.text }]}>{duration}</Text>
            </View>
            <View style={[styles.track, { backgroundColor: withAlpha(bar.color ?? theme.action, 0.22) }]}>
              <View
                style={[styles.fill, { width: `${Math.max(3, bar.ratio * 100)}%`, backgroundColor: bar.color ?? theme.bar }]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  row: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { ...type.label, flexShrink: 1, flexGrow: 1 },
  duration: { ...type.label, fontWeight: '700', fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
