import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { averageLevels, type CategoryStat } from '../../domain/categoryStats';
import type { PeriodRange } from '../../domain/stats';
import type { LocalDate } from '../../domain/types';
import { useCharacterStats } from '../../hooks/useCharacterStats';
import { en } from '../../i18n/en';
import { CharacterRadar } from './CharacterRadar';
import { Panel } from './Panel';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';

const MIN_AXES = 3;
/** Centered above the two stat columns. */
const CHART_SIZE = 220;

/** One decimal, the way an average level reads ("6.6"); whole numbers stay whole. */
const levelText = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

/**
 * Domains on Stats: a title and one figure like Discipline (average level of the visible domains,
 * with its change since the start of the period), the radar centered, then the domains in two columns.
 * Levels are lifetime totals; the dashed outline and the "+N" show what the period added.
 */
export function CharacterSection({ range, today, periodLabel }: { range: PeriodRange; today: LocalDate; periodLabel: string }) {
  const { colors } = useTheme();
  const stats = useCharacterStats(range, today);
  const [selected, setSelected] = useState<string | null>(null);

  if (!stats) return null;
  const toggle = (id: string) => setSelected((current) => (current === id ? null : id));
  const grew = stats.some((stat) => stat.level > stat.previousLevel);
  const focus = stats.find((stat) => stat.categoryId === selected) ?? null;
  // Two columns under the chart: the first half of the domains on the left, the rest on the right.
  const half = Math.ceil(stats.length / 2);
  const column = (items: readonly CategoryStat[]) => (
    <View style={styles.column}>
      {items.map((stat) => (
        <StatCell key={stat.categoryId} stat={stat} selected={selected === stat.categoryId} onPress={() => toggle(stat.categoryId)} />
      ))}
    </View>
  );
  const statList = (
    <View style={styles.columns}>
      {column(stats.slice(0, half))}
      {column(stats.slice(half))}
    </View>
  );

  return (
    <Panel variant="cell" style={styles.sheet}>
      <DomainsHeader stats={stats} period={range.period} periodLabel={periodLabel} />
      {stats.length >= MIN_AXES ? (
        <CharacterRadar stats={stats} selected={selected} onSelect={toggle} size={CHART_SIZE} />
      ) : (
        <Text style={[styles.note, { color: colors.textMuted }]}>{en.character.tooFew}</Text>
      )}
      {grew ? (
        <Text style={[styles.note, styles.center, { color: colors.textFaint }]}>
          {en.character.compareLegend[range.period]}
        </Text>
      ) : null}
      {statList}
      {/* The rule only shows with a tapped stat, so the sheet stays short. */}
      {focus ? (
        <Text style={[styles.note, { color: colors.textFaint }]}>
          {`${focus.name} · ${en.character.xpToNext(Math.ceil(focus.xpToNext))}. ${en.character.rule}`}
        </Text>
      ) : null}
    </Panel>
  );
}

function DomainsHeader({
  stats,
  period,
  periodLabel,
}: {
  stats: readonly CategoryStat[];
  period: PeriodRange['period'];
  periodLabel: string;
}) {
  const { colors } = useTheme();
  const average = averageLevels(stats);
  const current = average ? Math.round(average.current * 10) / 10 : null;

  return (
    <View style={styles.head}>
      <View style={styles.headText}>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {en.character.title}
        </Text>
        <Text style={[styles.note, { color: colors.textMuted }]}>{en.character.subtitle(periodLabel)}</Text>
      </View>
      {current !== null ? (
        <View style={styles.score} accessible accessibilityLabel={en.character.scoreA11y(levelText(current))}>
          <Text style={[styles.scoreValue, { color: colors.secondary }]}>
            {levelText(current)}
            <Text style={[styles.scoreUnit, { color: colors.textFaint }]}>{` ${en.character.avgLabel}`}</Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function StatCell({ stat, selected, onPress }: { stat: CategoryStat; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const gained = stat.level - stat.previousLevel;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-selected={selected}
      accessibilityLabel={[
        en.character.axisA11y(en.character.stats[stat.stat], stat.level, stat.name),
        gained > 0 ? en.character.gainedA11y(gained) : null,
      ]
        .filter(Boolean)
        .join(', ')}
      style={[styles.cell, selected && { backgroundColor: withAlpha(stat.color, 0.12) }]}
    >
      <MaterialCommunityIcons name={stat.icon as never} size={16} color={stat.color} />
      <View style={styles.cellHead}>
        <Text style={[styles.stat, { color: colors.text }]} numberOfLines={1}>
          {en.character.stats[stat.stat]}
        </Text>
        <Text style={[styles.level, { color: stat.color }]}>
          {gained > 0 ? (
            <Text style={[styles.gained, { color: colors.trend.improving }]}>{`${en.character.gained(gained)} `}</Text>
          ) : null}
          {en.character.levelShort(stat.level)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  headText: { flex: 1, gap: 2 },
  title: { ...type.h2 },
  score: { alignItems: 'flex-end' },
  scoreValue: { fontFamily: rpgFont.display, fontSize: 34, lineHeight: 38, fontVariant: ['tabular-nums'] },
  scoreUnit: { fontSize: 12, fontWeight: '400' },
  note: { ...type.caption },
  center: { textAlign: 'center' },
  columns: { flexDirection: 'row', gap: space.sm },
  column: { flex: 1, minWidth: 0, gap: 1 },
  cell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.xs,
    paddingVertical: 3,
    borderRadius: 6,
  },
  cellHead: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 4 },
  stat: { fontFamily: rpgFont.display, fontSize: 14, lineHeight: 17, flexShrink: 1 },
  level: { fontFamily: rpgFont.hudMedium, fontSize: 12, lineHeight: 15, fontWeight: '700' },
  gained: { fontSize: 11, fontWeight: '700' },
});
