import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import type { PeriodRange } from '../../domain/stats';
import type { LocalDate } from '../../domain/types';
import { useCharacterStats } from '../../hooks/useCharacterStats';
import { useDiscipline } from '../../hooks/useDiscipline';
import type { StatsView } from '../../hooks/useStats';
import { useSummarySparklines } from '../../hooks/useSummarySparklines';
import { en, formatDuration } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';
import type { IconName } from './HabitBadge';
import { Panel } from './Panel';

interface Props {
  range: PeriodRange;
  today: LocalDate;
  view: StatsView | undefined;
}

type Tone = 'up' | 'down' | 'flat' | 'none';

interface Cell {
  key: string;
  icon: IconName;
  label: string;
  value: string;
  /** Change vs the previous period, beside the value; null shows nothing. */
  delta: string | null;
  tone: Tone;
}

const toneOf = (delta: number | null): Tone => (delta === null ? 'none' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat');

/**
 * The period at a glance, first thing under the filter: Discipline score, focus time and character
 * levels gained; Discipline and focus show their change vs the previous period beside the value.
 */
export function StatsVerdictStrip({ range, today, view }: Props) {
  const { colors } = useTheme();
  const discipline = useDiscipline(range, today);
  const focus = useSummarySparklines(range, today).focus;
  const stats = useCharacterStats(range, today);
  const copy = en.stats.verdict;

  const score = discipline?.score == null ? null : Math.floor(discipline.score);
  const scoreDelta =
    score !== null && discipline?.previousScore != null ? score - Math.floor(discipline.previousScore) : null;
  const focusChange = focus.metric?.changePercent ?? null;
  const focusDelta = focusChange === null ? null : Math.round(focusChange);
  const gained = stats?.reduce((sum, stat) => sum + Math.max(0, stat.level - stat.previousLevel), 0) ?? null;

  const cells: Cell[] = [
    {
      key: 'discipline',
      icon: 'shield-star-outline',
      label: copy.discipline,
      value: discipline === undefined ? '…' : score === null ? '—' : String(score),
      delta: scoreDelta === null ? null : copy.points(scoreDelta),
      tone: toneOf(scoreDelta),
    },
    {
      key: 'focus',
      icon: 'timer-outline',
      label: copy.focus,
      value: view === undefined ? '…' : formatDuration(view.kpis.focusSec),
      delta: focusDelta === null ? null : en.home.focusWeek.percent(focusDelta),
      tone: toneOf(focusDelta),
    },
    {
      key: 'levels',
      icon: 'arrow-up-bold-circle-outline',
      label: copy.levels,
      value: gained === null ? '…' : copy.levelsValue(gained),
      delta: null,
      tone: 'none',
    },
  ];

  const toneColor = (tone: Tone) =>
    tone === 'up' ? colors.trend.improving : tone === 'down' ? colors.trend.declining : colors.textMuted;

  return (
    <Panel variant="cell" style={styles.panel}>
      {cells.map((cell, index) => (
        <View
          key={cell.key}
          style={[styles.cell, index > 0 && [styles.separated, { borderLeftColor: colors.cellBorder }]]}
          accessible
          accessibilityLabel={copy.a11y(cell.label, cell.value, cell.delta ?? copy.noBaseline)}
        >
          <View style={styles.labelRow}>
            <MaterialCommunityIcons name={cell.icon} size={14} color={colors.secondary} />
            <Text style={[styles.label, { color: colors.textMuted }]} numberOfLines={1}>
              {cell.label}
            </Text>
          </View>
          {/* The change sits beside the value, not under it. */}
          <View style={styles.valueRow}>
            <Text style={[styles.value, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
              {cell.value}
            </Text>
            {cell.delta ? (
              <Text style={[styles.delta, { color: toneColor(cell.tone) }]} numberOfLines={1}>
                {cell.delta}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { flexDirection: 'row', paddingVertical: space.sm, paddingHorizontal: 0 },
  cell: { flex: 1, minWidth: 0, gap: 2, paddingHorizontal: space.sm },
  separated: { borderLeftWidth: StyleSheet.hairlineWidth },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { ...type.caption, fontFamily: rpgFont.hud, flexShrink: 1 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  value: { fontFamily: rpgFont.display, fontSize: 24, lineHeight: 28, flexShrink: 1 },
  delta: { fontSize: 11, lineHeight: 14, fontFamily: rpgFont.hud, flexShrink: 0 },
});
