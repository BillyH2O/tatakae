import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type DisciplineAxis, type DisciplineAxisId } from '../../domain/discipline';
import type { PeriodRange } from '../../domain/stats';
import type { LocalDate } from '../../domain/types';
import { useDiscipline } from '../../hooks/useDiscipline';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, rpgFont, space, type } from '../theme/tokens';
import { DISCIPLINE_ICONS, DisciplineRadar } from './DisciplineRadar';
import { Panel } from './Panel';
import { RadarSplit } from './RadarSplit';
import { radarSampleText } from './radarText';

const floor100 = (value: number) => Math.min(100, Math.max(0, Math.floor(value)));

function sampleText(axis: DisciplineAxis): string {
  if (axis.source) return radarSampleText(axis.source);
  const counts = axis.counts;
  if (axis.axis === 'habits') {
    return counts && counts.planned > 0 ? en.discipline.habitsSample(counts.done, counts.planned) : en.discipline.habitsMissing;
  }
  return counts && counts.planned > 0 ? en.discipline.missionsSample(counts.done, counts.planned) : en.discipline.missionsMissing;
}

function explainText(axis: DisciplineAxis): string {
  if (axis.axis === 'habits' || axis.axis === 'missions') return en.discipline.explain[axis.axis];
  return en.home.form.explain[axis.source?.axis ?? 'endurance'];
}

interface Props {
  range: PeriodRange;
  today: LocalDate;
  /** The selected period as the toolbar shows it ("2 – 8 Nov 2026"). */
  periodLabel: string;
}

/**
 * Discipline on Stats, for the selected period: one overall score out of 100 and the 5-axis radar
 * with its scores beside it (dashed outline = previous period). Tapping a row
 * (or an icon) shows what it measures and how it is computed.
 */
export function DisciplineSection({ range, today, periodLabel }: Props) {
  const { colors } = useTheme();
  const result = useDiscipline(range, today);
  const previousName = en.discipline.previous[range.period];
  const [selected, setSelected] = useState<DisciplineAxisId | null>(null);
  const toggle = (axis: DisciplineAxisId) => setSelected((current) => (current === axis ? null : axis));

  if (!result) {
    return (
      <Panel variant="cell" style={styles.cell}>
        <Text style={[styles.title, { color: colors.text }]}>{en.discipline.title}</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          {result === null ? en.discipline.nothingYet : en.stats.loading}
        </Text>
      </Panel>
    );
  }

  const score = result.score === null ? null : floor100(result.score);
  const focus = result.axes.find((axis) => axis.axis === selected) ?? null;
  const hasPrevious = result.axes.some((axis) => axis.previous !== null);

  return (
    <Panel variant="cell" style={styles.cell}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            {en.discipline.title}
          </Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>{en.discipline.subtitle(periodLabel)}</Text>
        </View>
        <View style={styles.score} accessible accessibilityLabel={score === null ? en.discipline.noScore : en.discipline.scoreA11y(score)}>
          <Text style={[styles.scoreValue, { color: score === null ? colors.textFaint : colors.secondary }]}>
            {score === null ? '—' : score}
            {score === null ? null : <Text style={[styles.outOf, { color: colors.textFaint }]}>{en.discipline.outOf}</Text>}
          </Text>
        </View>
      </View>

      {score === null ? <Text style={[styles.caption, { color: colors.textMuted }]}>{en.discipline.noScore}</Text> : null}
      <RadarSplit
        chart={(size) => <DisciplineRadar axes={result.axes} selected={selected} onSelect={toggle} size={size} />}
        rows={
          <View style={styles.rows}>
            {result.axes.map((axis) => (
              <AxisRow key={axis.axis} axis={axis} selected={selected === axis.axis} onPress={() => toggle(axis.axis)} />
            ))}
          </View>
        }
      />
      {hasPrevious ? (
        <Text style={[styles.caption, styles.center, { color: colors.textFaint }]}>{en.discipline.dashed(previousName)}</Text>
      ) : null}

      {focus ? (
        <View style={[styles.explain, { borderColor: colors.cellBorder, backgroundColor: colors.cell }]} accessibilityLiveRegion="polite">
          <Text style={[styles.explainTitle, { color: colors.text }]}>{en.discipline.meaning[focus.axis]}.</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>{sampleText(focus)}</Text>
          <Text style={[styles.caption, { color: colors.textFaint }]}>{explainText(focus)}</Text>
        </View>
      ) : null}
    </Panel>
  );
}

function AxisRow({ axis, selected, onPress }: { axis: DisciplineAxis; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const value = axis.value === null ? null : floor100(axis.value);
  const name = en.discipline.axes[axis.axis];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value === null ? en.home.form.noValueA11y(name) : en.home.form.valueA11y(name, value)}
      accessibilityHint={sampleText(axis)}
      aria-expanded={selected}
      style={[styles.row, selected && { backgroundColor: withAlpha(colors.secondary, 0.14) }]}
    >
      <View style={styles.rowHead}>
        <MaterialCommunityIcons
          name={DISCIPLINE_ICONS[axis.axis]}
          size={16}
          color={value === null ? colors.textFaint : colors.secondary}
        />
        <Text style={[styles.name, { color: value === null ? colors.textMuted : colors.text }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.value, { color: value === null ? colors.textFaint : colors.secondary }]}>
          {value === null ? '—' : value}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  headText: { flex: 1, gap: 2 },
  title: { ...type.h2 },
  caption: { ...type.caption },
  center: { textAlign: 'center' },
  score: { alignItems: 'flex-end' },
  scoreValue: { fontFamily: rpgFont.display, fontSize: 34, lineHeight: 38, fontVariant: ['tabular-nums'] },
  outOf: { fontSize: 12, fontWeight: '400' },
  rows: { gap: 2 },
  row: { paddingHorizontal: space.xs, paddingVertical: 4, borderRadius: radius.sm },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  name: { ...type.label, flex: 1, minWidth: 0 },
  value: { fontFamily: rpgFont.hudMedium, fontSize: 15, lineHeight: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  explain: { gap: space.xs, padding: space.sm, borderRadius: radius.md, borderWidth: border.thin },
  explainTitle: { ...type.label },
});
