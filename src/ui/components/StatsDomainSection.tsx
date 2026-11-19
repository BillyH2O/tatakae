import { StyleSheet, Text } from 'react-native';

import type { CategoryBar } from '../../domain/totals';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { CategoryBars } from './CategoryBars';
import { Panel } from './Panel';

interface Props {
  categories: readonly CategoryBar[] | undefined;
  periodLabel: string;
}

/** Focus by category for the week or month shown in the toolbar. */
export function StatsDomainSection({ categories, periodLabel }: Props) {
  const { colors } = useTheme();
  return (
    <Panel variant="cell" style={styles.cell}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {en.stats.sections.domain}
      </Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>{periodLabel}</Text>
      {categories === undefined ? (
        <Text style={[styles.caption, { color: colors.textMuted }]}>{en.stats.loading}</Text>
      ) : categories.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textMuted }]}>{en.stats.categories.empty}</Text>
      ) : (
        <CategoryBars bars={categories} />
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  cell: { gap: space.sm },
  title: { ...type.h2 },
  caption: { ...type.caption },
  empty: { ...type.body },
});
