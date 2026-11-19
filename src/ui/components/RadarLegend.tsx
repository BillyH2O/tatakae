import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { RadarAxisId, RadarAxisResult } from '../../domain/radar';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space, type } from '../theme/tokens';
import { radarAxisA11y, radarSampleText, radarStopsText, radarValueText } from './radarText';

interface Props {
  axes: readonly RadarAxisResult[];
  selected: RadarAxisId | null;
  onSelect: (axis: RadarAxisId | null) => void;
  /** Large text: one full row per axis, with what it is based on. */
  detailed?: boolean;
  /** Tighter rows when shown beside the radar chart. */
  aside?: boolean;
}

/** Name and value of each axis next to the radar; tapping one toggles its explanation. */
export function RadarLegend({ axes, selected, onSelect, detailed, aside }: Props) {
  const { colors: theme } = useTheme();
  return (
    <View style={[styles.list, aside && styles.listAside]}>
      {axes.map((axis) => {
        const isSelected = selected === axis.axis;
        return (
          <Pressable
            key={axis.axis}
            onPress={() => onSelect(isSelected ? null : axis.axis)}
            style={[styles.row, aside && styles.rowAside, isSelected && { backgroundColor: withAlpha(theme.secondary, 0.18) }]}
            accessibilityRole="button"
            accessibilityLabel={radarAxisA11y(axis)}
            aria-expanded={isSelected}
          >
            <View style={styles.main}>
              <Text style={[styles.name, { color: theme.textMuted }]} numberOfLines={1}>
                {en.home.form.axes[axis.axis]}
              </Text>
              {detailed ? <Text style={[styles.sample, { color: theme.textMuted }]}>{radarSampleText(axis)}</Text> : null}
            </View>
            <Text
              style={[
                styles.value,
                { color: axis.value === null ? theme.textFaint : theme.secondary },
              ]}
            >
              {radarValueText(axis)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Explanation of the selected axis: what the figure is based on and how it is computed. */
export function RadarExplanation({ axis }: { axis: RadarAxisResult }) {
  const { colors: theme } = useTheme();
  const stops = radarStopsText(axis);
  return (
    <View
      style={[
        styles.explain,
        { borderColor: theme.cellBorder, backgroundColor: theme.cell },
      ]}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.explainTitle, { color: theme.text }]}>
        {en.home.form.axes[axis.axis]} · {axis.value === null ? en.home.form.insufficient : `${axis.value.toFixed(1)} / 100`}
      </Text>
      <Text style={[styles.explainText, { color: theme.text }]}>{en.home.form.meaning[axis.axis]}.</Text>
      <Text style={[styles.explainText, { color: theme.textMuted }]}>{radarSampleText(axis)}</Text>
      <Text style={[styles.explainText, { color: theme.textFaint }]}>{en.home.form.explain[axis.axis]}</Text>
      {stops ? <Text style={[styles.explainText, { color: theme.textMuted }]}>{stops}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 2 },
  listAside: { flex: 1, justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 34,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
  },
  rowAside: { minHeight: 30, paddingHorizontal: space.xs },
  main: { flex: 1, minWidth: 0 },
  name: { ...type.label },
  sample: { ...type.caption },
  value: { ...type.h2, fontWeight: '700', minWidth: 32, textAlign: 'right', fontVariant: ['tabular-nums'] },
  explain: {
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.md,
    borderWidth: border.thin,
  },
  explainTitle: { ...type.label },
  explainText: { ...type.caption },
});
