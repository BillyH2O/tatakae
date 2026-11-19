import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LeaderboardEntry, LeaderboardMetric } from '../../domain/leaderboard';
import { en, formatDurationCompact } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { border, leaderboardUi, rpgFont, space } from '../theme/tokens';
import { LeaderboardAvatar } from './LeaderboardAvatar';
import { type LeaderboardIcon, metricDisplay, screenLabel } from './leaderboardFormat';

const t = en.leaderboard;

interface Props {
  entry: LeaderboardEntry;
  metric: LeaderboardMetric;
  isMe: boolean;
  onPress: (entry: LeaderboardEntry) => void;
}

function Fact({ icon, label, a11y, dim }: { icon: LeaderboardIcon; label: string; a11y: string; dim?: boolean }) {
  const { colors } = useTheme();
  const ink = dim ? colors.textFaint : colors.textMuted;
  return (
    <View style={styles.fact} accessible accessibilityLabel={a11y}>
      <MaterialCommunityIcons name={icon} size={12} color={ink} />
      <Text style={[styles.factText, { color: ink }]}>{label}</Text>
    </View>
  );
}

/** One player below the podium: rank, portrait, name and level, three measured facts, the ranked value. */
export const LeaderboardRow = memo(function LeaderboardRow({ entry, metric, isMe, onPress }: Props) {
  const { colors, palette } = useTheme();
  const display = metricDisplay(entry, metric);
  const focus = formatDurationCompact(entry.focusSec);
  const screen = screenLabel(entry);
  const streak = t.days(entry.activeDays, entry.periodDays);

  return (
    <Pressable
      onPress={() => onPress(entry)}
      accessibilityRole="button"
      accessibilityLabel={t.rowA11y(entry.rank, isMe ? t.you : entry.pseudo, `${display.value} ${display.unit}`)}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.divider },
        isMe && {
          backgroundColor: withAlpha(palette.secondary, 0.12),
          borderLeftColor: palette.secondary,
          boxShadow: `inset 0 0 18px ${withAlpha(palette.secondary, 0.18)}`,
        },
        pressed && { backgroundColor: withAlpha(colors.text, 0.05) },
      ]}
    >
      <Text style={[styles.rank, { color: isMe ? palette.secondary : colors.textMuted }]} numberOfLines={1}>
        {entry.rank}
      </Text>
      <View style={[styles.ring, { borderColor: isMe ? palette.secondary : colors.borderStrong }]}>
        <LeaderboardAvatar url={entry.avatarUrl} size={leaderboardUi.rowAvatar} />
      </View>
      <View style={styles.body}>
        <View style={styles.nameLine}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {isMe ? `${entry.pseudo} · ${t.you}` : entry.pseudo}
          </Text>
          <Text style={[styles.level, { color: palette.secondary, borderColor: withAlpha(palette.secondary, 0.45) }]}>
            {t.level(entry.level)}
          </Text>
        </View>
        <View style={styles.facts}>
          <Fact icon="timer-sand" label={focus} a11y={t.focusA11y(focus)} />
          <Fact icon="cellphone" label={screen} a11y={t.screenA11y(screen)} dim={entry.screenAvgSec === null} />
          <Fact icon="fire" label={streak} a11y={t.streakA11y(streak)} />
        </View>
      </View>
      <View style={styles.score}>
        <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>
          {display.value}
        </Text>
        <Text style={[styles.unit, { color: colors.textFaint }]} numberOfLines={1}>
          {display.unit}
        </Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 64,
    paddingVertical: space.sm,
    paddingRight: space.sm,
    paddingLeft: space.xs,
    borderBottomWidth: border.hairline,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  // Left-aligned so every rank starts on the list's edge; the fixed width keeps the portraits in a column.
  rank: {
    width: 28,
    textAlign: 'left',
    fontFamily: font.button,
    fontSize: 14,
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
  ring: { borderWidth: border.thin, borderRadius: 999, padding: 1.5 },
  body: { flex: 1, minWidth: 0, gap: 3 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flexShrink: 1, fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 19 },
  level: {
    fontFamily: font.bodyMedium,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.4,
    paddingHorizontal: 5,
    borderWidth: border.thin,
    borderRadius: 4,
    overflow: 'hidden',
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: 2 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  factText: { fontFamily: font.body, fontSize: 12, lineHeight: 15, fontVariant: ['lining-nums', 'tabular-nums'] },
  score: { alignItems: 'flex-end', minWidth: 58 },
  value: { fontFamily: rpgFont.display, fontSize: 22, lineHeight: 26, fontVariant: ['lining-nums', 'tabular-nums'] },
  unit: { fontFamily: font.body, fontSize: 10, lineHeight: 12, letterSpacing: 0.6, textTransform: 'uppercase' },
});
