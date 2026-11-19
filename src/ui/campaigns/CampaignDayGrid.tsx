import { StyleSheet, Text, View } from 'react-native';

import type { CampaignCellState } from '../../domain/campaigns';
import type { LocalDate } from '../../domain/types';
import { en, formatDayShort } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

const t = en.campaigns;
const GAP = 4;
const LEGEND: readonly CampaignCellState[] = ['complete', 'partial', 'missed', 'today', 'future'];

/** Every day of the campaign as one square; the legend lists only the states on the grid. */
export function CampaignDayGrid({
  cells,
  color,
}: {
  cells: readonly { day: LocalDate; state: CampaignCellState }[];
  color: string;
}) {
  const { colors } = useTheme();
  // A week per row for short campaigns; longer ones fold into rows of 11 (66 days = 6 rows).
  const columns = cells.length > 49 ? 11 : 7;

  const paint = (state: CampaignCellState) => {
    switch (state) {
      case 'complete':
        return { backgroundColor: color, borderColor: color };
      case 'partial':
        return { backgroundColor: withAlpha(color, 0.32), borderColor: withAlpha(color, 0.5) };
      case 'missed':
        return { backgroundColor: withAlpha(colors.danger, 0.16), borderColor: withAlpha(colors.danger, 0.35) };
      case 'today':
        return { backgroundColor: withAlpha(color, 0.08), borderColor: color, borderWidth: 2 };
      case 'future':
        return { backgroundColor: withAlpha(colors.text, 0.06), borderColor: withAlpha(colors.text, 0.1) };
      case 'notJoined':
        return { backgroundColor: 'transparent', borderColor: withAlpha(colors.text, 0.08) };
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {cells.map((cell) => (
          <View
            key={cell.day}
            style={[styles.slot, { width: `${100 / columns}%` }]}
            accessible
            accessibilityLabel={t.dayA11y(formatDayShort(cell.day), t.legend[cell.state])}
          >
            <View style={[styles.cell, paint(cell.state)]} />
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        {LEGEND.filter((state) => cells.some((cell) => cell.state === state)).map((state) => (
          <View key={state} style={styles.legendItem}>
            <View style={[styles.legendSwatch, paint(state)]} />
            <Text style={[styles.legendLabel, { color: colors.textMuted }]}>{t.legend[state]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -GAP / 2 },
  slot: { padding: GAP / 2, aspectRatio: 1 },
  cell: { flex: 1, borderRadius: radius.sm, borderWidth: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1 },
  legendLabel: { ...type.caption },
});
