import { StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import type { LocalDate } from '../../domain/types';
import { useHeatmap } from '../../hooks/useStats';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { Heatmap } from './Heatmap';
import { Panel } from './Panel';

interface Props {
  today: LocalDate;
}

/** Long-range regularity grid (same scores as the week calendar). */
export function StatsRegularitySection({ today }: Props) {
  const { colors } = useTheme();
  const heatmap = useHeatmap(today);

  return (
    <Panel variant="cell" style={styles.cell}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {en.stats.sections.regularity}
        </Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>{en.stats.heatmap.subtitle(PRODUCT.stats.heatmapWeeks)}</Text>
      </View>
      {heatmap ? <Heatmap grid={heatmap} /> : <Text style={[styles.caption, { color: colors.textMuted }]}>{en.stats.loading}</Text>}
    </Panel>
  );
}

const styles = StyleSheet.create({
  cell: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  title: { ...type.h2 },
  caption: { ...type.caption },
});
