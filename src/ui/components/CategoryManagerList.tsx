import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { hideCategory, listCategories, reorderCategories, showCategory } from '../../db/repositories';
import { statOfCategory } from '../../domain/categoryStats';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { dataEvents } from '../../services/dataEvents';
import { useTheme } from '../theme/ThemeProvider';
import { border, space, type } from '../theme/tokens';
import { FeatureScreenHeader, HeaderChip } from './FeatureScreenHeader';
import { HabitBadge } from './HabitBadge';
import { ListGroup } from './ListRow';

/**
 * The 8 fixed categories. They cannot be created, renamed or deleted: the player only hides the
 * ones they do not use (history stays) and sets their order.
 */
export function CategoryManagerList({ title }: { title: string }) {
  const db = useDb();
  const { colors } = useTheme();
  const { data: categories } = useQuery(['categories'], (d) => listCategories(d, { includeArchived: true }));
  const [error, setError] = useState<string | null>(null);
  const list = categories ?? [];
  const visibleCount = list.filter((category) => category.archivedAt === null).length;

  const run = (write: () => Promise<void>) => {
    setError(null);
    write().then(
      () => dataEvents.emit('categories'),
      () => setError(en.quests.saveFailed),
    );
  };

  const move = (id: string, direction: -1 | 1) =>
    run(async () => {
      const ids = list.map((category) => category.id);
      const index = ids.indexOf(id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= ids.length) return;
      [ids[index], ids[target]] = [ids[target]!, ids[index]!];
      await reorderCategories(db, ids, systemClock.now());
    });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <FeatureScreenHeader title={title} showBack />
      <Text style={[styles.note, { color: colors.textFaint }]}>{en.settings.fixedCategoriesNote}</Text>
      {error ? <Text style={[styles.note, { color: colors.danger }]}>{error}</Text> : null}
      {categories === undefined ? (
        <Text style={[styles.note, { color: colors.textMuted }]}>…</Text>
      ) : (
        <ListGroup>
          {list.map((category, index) => {
            const hidden = category.archivedAt !== null;
            const stat = statOfCategory(category.id);
            return (
              <View
                key={category.id}
                style={[styles.row, index > 0 && [styles.separated, { borderTopColor: colors.cellBorder }]]}
              >
                <View style={hidden ? styles.dim : null}>
                  <HabitBadge icon={category.icon} color={category.color} size={32} exact />
                </View>
                <View style={[styles.names, hidden ? styles.dim : null]}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {category.name}
                  </Text>
                  {stat ? (
                    <Text style={[styles.stat, { color: category.color }]} numberOfLines={1}>
                      {en.character.stats[stat]}
                    </Text>
                  ) : null}
                </View>
                <HeaderChip
                  icon="chevron-up"
                  accessibilityLabel={en.categoryManager.moveUpA11y(category.name)}
                  disabled={index === 0}
                  onPress={() => move(category.id, -1)}
                />
                <HeaderChip
                  icon="chevron-down"
                  accessibilityLabel={en.categoryManager.moveDownA11y(category.name)}
                  disabled={index === list.length - 1}
                  onPress={() => move(category.id, 1)}
                />
                <HeaderChip
                  icon={hidden ? 'eye-off-outline' : 'eye-outline'}
                  accessibilityLabel={
                    hidden ? en.settings.showCategoryA11y(category.name) : en.settings.hideCategoryA11y(category.name)
                  }
                  onPress={() => {
                    // Hiding the last one would leave every category picker empty.
                    if (!hidden && visibleCount <= 1) {
                      setError(en.settings.keepOneCategory);
                      return;
                    }
                    run(() =>
                      hidden
                        ? showCategory(db, category.id, systemClock.now())
                        : hideCategory(db, category.id, systemClock.now()),
                    );
                  }}
                />
              </View>
            );
          })}
        </ListGroup>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.lg },
  note: { ...type.caption },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 56,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  separated: { borderTopWidth: border.thin },
  names: { flex: 1 },
  name: { ...type.body },
  stat: { ...type.caption, fontWeight: '700' },
  dim: { opacity: 0.4 },
});
