import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { RadarAxisId, RadarAxisResult } from '../../domain/radar';
import { useRadar } from '../../hooks/useHome';
import type { PeriodRange } from '../../domain/stats';
import type { LocalDate } from '../../domain/types';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, rpgFont, space, type } from '../theme/tokens';
import { Panel } from './Panel';
import { ProgressBar } from './ProgressBar';
import { RadarChart } from './RadarChart';
import { RadarExplanation } from './RadarLegend';
import { RadarSplit } from './RadarSplit';
import { radarAxisA11y, radarValueText } from './radarText';

interface Props {
  today: LocalDate;
  range: PeriodRange;
  /** The selected period as the toolbar shows it. */
  periodLabel: string;
}

/**
 * Focus form over the selected Stats period (days after today left out). The chart gives the shape;
 * beside it one short row per axis (name, score, bar). Tapping a row opens what it measures and how.
 */
export function StatsFormSection({ today, range, periodLabel }: Props) {
  const { colors } = useTheme();
  const [radarAxis, setRadarAxis] = useState<RadarAxisId | null>(null);
  const radar = useRadar(today, range);
  const toggle = (axis: RadarAxisId) => setRadarAxis((current) => (current === axis ? null : axis));

  return (
    <Panel variant="cell" style={styles.cell}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {en.home.form.title}
      </Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>{en.home.form.subtitle(periodLabel)}</Text>
      {radar ? (
        <>
          <RadarSplit
            chart={(size) => <RadarChart axes={radar} selected={radarAxis} onSelect={toggle} size={size} showValues={false} />}
            rows={
              <View style={styles.rows}>
                {radar.map((axis) => (
                  <AxisRow key={axis.axis} axis={axis} selected={radarAxis === axis.axis} onPress={() => toggle(axis.axis)} />
                ))}
              </View>
            }
          />
          {radarAxis ? <RadarExplanation axis={radar.find((axis) => axis.axis === radarAxis)!} /> : null}
        </>
      ) : (
        <Text style={[styles.caption, { color: colors.textMuted }]}>{en.stats.loading}</Text>
      )}
    </Panel>
  );
}

function AxisRow({ axis, selected, onPress }: { axis: RadarAxisResult; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const missing = axis.value === null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={radarAxisA11y(axis)}
      aria-expanded={selected}
      style={[styles.row, selected && { backgroundColor: withAlpha(colors.secondary, 0.14) }]}
    >
      <View style={styles.rowHead}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {en.home.form.axes[axis.axis]}
        </Text>
        <Text style={[styles.value, { color: missing ? colors.textFaint : colors.secondary }]}>{radarValueText(axis)}</Text>
      </View>
      <ProgressBar progress={missing ? 0 : Math.min(100, axis.value!) / 100} height={3} color={colors.secondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { gap: space.sm },
  title: { ...type.h2 },
  caption: { ...type.caption },
  rows: { gap: 2 },
  row: { gap: 3, paddingHorizontal: space.xs, paddingVertical: 4, borderRadius: radius.sm },
  rowHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  name: { ...type.label, flex: 1, minWidth: 0 },
  value: { fontFamily: rpgFont.hudMedium, fontSize: 15, lineHeight: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
