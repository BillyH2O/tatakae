import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { HabitRegularityView } from '../../hooks/useStats';
import type { LocalDate } from '../../domain/types';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { HabitBadge } from './HabitBadge';
import { HabitHeatmap } from './HabitHeatmap';

/** One habit: badge, name, completion rate and streak, then (unless `showGrid` is off) its own grid in its color. */
export function HabitRegularityCard({
  view,
  today,
  onPress,
  layout = 'columns',
  showGrid = true,
}: {
  view: HabitRegularityView;
  today: LocalDate;
  onPress?: () => void;
  layout?: 'columns' | 'rows';
  showGrid?: boolean;
}) {
  const { colors } = useTheme();
  const { habit, grid, stats } = view;
  const streak =
    stats.planned === 0
      ? en.quests.habitStats.none
      : `${en.quests.habitStats.streak(stats.currentStreak)} · ${en.quests.habitStats.best(stats.bestStreak)}`;
  const gridLabel = en.stats.habits.a11y(habit.title, stats.done, stats.planned);

  const body = (
    <>
      <View style={styles.head}>
        <HabitBadge icon={habit.icon} color={habit.color} size={36} />
        <View style={styles.main}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {habit.title}
          </Text>
          <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>
            {streak}
          </Text>
        </View>
        {stats.ratePercent === null ? null : (
          <Text style={[styles.rate, { color: habit.color }]}>{en.quests.habitStats.rate(stats.ratePercent)}</Text>
        )}
        {onPress ? (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
          </View>
        ) : null}
      </View>
      {showGrid ? (
        <HabitHeatmap
          layout={layout}
          grid={grid}
          color={habit.color}
          today={today}
          accessibilityLabel={gridLabel}
          accessible={!onPress}
          legend={false}
        />
      ) : null}
    </>
  );

  if (!onPress) return <View style={styles.root}>{body}</View>;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={en.stats.habits.openA11y(habit.title, stats.done, stats.planned)}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pressed: { opacity: 0.7 },
  main: { flex: 1, minWidth: 0, gap: 1 },
  title: { ...type.body, fontWeight: '600' },
  sub: { ...type.caption },
  rate: { ...type.label, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
