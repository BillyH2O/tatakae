import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type SessionHistoryItem, sessionBadges } from '../../domain/stats';
import { toLocalDate } from '../../domain/time/localDate';
import { en, formatDayShort, formatDuration, formatTimeOfDay } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { space, touch, type } from '../theme/tokens';

function categoryLabel(item: SessionHistoryItem): string {
  if (item.categoryName === null) return en.stats.history.uncategorized;
  return item.categoryArchived ? `${item.categoryName} (${en.stats.history.archived})` : item.categoryName;
}

function describe(item: SessionHistoryItem) {
  const day = formatDayShort(toLocalDate(item.startedAt));
  const duration = formatDuration(item.focusedSec);
  const category = categoryLabel(item);
  const badges: string[] = sessionBadges(item).map((badge) => en.stats.history.badges[badge]);
  if (item.rating !== null) badges.push(en.stats.history.rated(item.rating));
  const range = en.stats.history.endsAt(formatTimeOfDay(item.startedAt), formatTimeOfDay(item.endedAt));
  return { day, duration, category, badges, range };
}

/** One finished session in the history: when, how long, category · quest, badges as plain text. */
/** Memoized: loading the next page of the history must not redraw the rows already shown. */
export const SessionRow = memo(function SessionRow({
  item,
  onPress,
}: {
  item: SessionHistoryItem;
  /** Receives the session id, so the parent can pass one stable callback for every row. */
  onPress: (id: string) => void;
}) {
  const { colors: theme } = useTheme();
  const { day, duration, category, badges, range } = describe(item);
  return (
    <Pressable
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={en.stats.history.rowA11y(day, duration, category, badges.join(', '))}
    >
      <View style={styles.line}>
        <Text style={[styles.when, { color: theme.text }]} numberOfLines={1}>
          {en.stats.last.when(day, range)}
        </Text>
        <Text style={[styles.duration, { color: theme.figure }]}>{duration}</Text>
      </View>
      <Text style={[styles.category, { color: theme.textMuted }]} numberOfLines={1}>
        {item.questTitle ? `${category} · ${item.questTitle}` : category}
      </Text>
      {badges.length > 0 ? <Text style={[styles.badges, { color: theme.textFaint }]}>{badges.join(' · ')}</Text> : null}
    </Pressable>
  );
});

/** "Last session" block of the Stats screen: icon, title, when and duration, chevron. */
export function LastSessionCard({ item, onPress }: { item: SessionHistoryItem; onPress: () => void }) {
  const { colors: theme } = useTheme();
  const { day, duration, category, badges } = describe(item);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={en.stats.history.rowA11y(day, duration, category, badges.join(', '))}
    >
      <MaterialCommunityIcons name="file-document-outline" size={28} color={theme.actionBright} />
      <View style={styles.cardMain}>
        <Text style={[styles.cardLabel, { color: theme.textMuted }]}>{en.stats.last.title}</Text>
        <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
          {item.questTitle ?? category}
        </Text>
      </View>
      <View style={styles.cardSide}>
        <Text style={[styles.cardLabel, { color: theme.textMuted }]} numberOfLines={1}>
          {en.stats.last.when(day, formatTimeOfDay(item.startedAt))}
        </Text>
        <Text style={[styles.cardDuration, { color: theme.figure }]}>{duration}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={22} color={theme.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: touch.min, paddingVertical: space.sm, gap: 2 },
  pressed: { opacity: 0.7 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  when: { ...type.label, flexShrink: 1 },
  duration: { ...type.label, fontWeight: '700', fontVariant: ['tabular-nums'] },
  category: { ...type.caption },
  badges: { ...type.caption },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touch.min },
  cardMain: { flex: 1, minWidth: 0, gap: 2 },
  cardSide: { alignItems: 'flex-end', gap: 2 },
  cardLabel: { ...type.caption },
  cardTitle: { ...type.body, fontWeight: '600' },
  cardDuration: { ...type.body, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
