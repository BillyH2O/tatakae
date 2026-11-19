import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { QuestMetric } from '../../domain/questBoard';
import { useNow } from '../../hooks/useNow';
import { useQuestBoard } from '../../hooks/useQuestBoard';
import { en, formatTimeLeft } from '../../i18n/en';
import type { QuestBoardItem } from '../../services/questBoardService';
import { DayCardSteps, JournalDayCard } from '../journal/JournalDayCard';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';

const WHITE_GLYPH = '#FFFFFF';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const METRIC_ICON: Record<QuestMetric, IconName> = {
  focus_sessions: 'timer-sand',
  focus_minutes: 'timer-outline',
  blocker_sessions: 'shield-lock-outline',
  blocker_minutes: 'shield-half-full',
  habit_checks: 'check-circle-outline',
  streak_days: 'fire',
  journal_days: 'notebook-outline',
  why_reads: 'compass-outline',
};

/** Where to go to move the quest forward. */
const METRIC_ROUTE: Record<QuestMetric, Href> = {
  focus_sessions: '/focus',
  focus_minutes: '/focus',
  blocker_sessions: '/settings/blocker',
  blocker_minutes: '/settings/blocker',
  habit_checks: '/quests',
  streak_days: '/quests',
  journal_days: '/journal',
  why_reads: '/mon-pourquoi',
};

function itemTitle(item: QuestBoardItem): string {
  return item.title ?? en.questBoard.weekly[item.id]?.title ?? item.id;
}

/**
 * This week's XP quests, then the admin's limited-time quests. Read-only: the system pays a quest
 * by itself once the measured activity completes it, nobody ticks it.
 * Shared by the Quest board and the Quests tab ("XP" filter).
 */
export function QuestBoardSections({ inset = 0 }: { inset?: number }) {
  const router = useRouter();
  const { colors } = useTheme();
  const board = useQuestBoard().data;
  // Minute precision is enough for "ends in".
  const now = useNow(60_000);

  if (!board) return null;

  const row = (item: QuestBoardItem, tint: string, subtitle: string) => {
    const title = itemTitle(item);
    const { status, value, target } = item.progress;
    // 'ready' only lasts until the runtime pays it (a moment): shown as earned already.
    const earned = status === 'claimed' || status === 'ready';
    const trailing = earned ? (
        <View style={styles.claimed} accessibilityLabel={en.questBoard.earnedA11y(title, item.xp)}>
          <MaterialCommunityIcons name="check-decagram" size={18} color={tint} />
          <Text style={[styles.claimedLabel, { color: tint }]}>{en.questBoard.earned(item.xp)}</Text>
        </View>
      ) : (
        <DayCardSteps label={`${value}/${target}`} color={value > 0 ? tint : colors.textMuted} />
      );
    return (
      <JournalDayCard
        key={item.key}
        title={title}
        subtitle={subtitle}
        subtitleColor={earned ? colors.textFaint : colors.textMuted}
        tint={tint}
        finished={earned}
        effect={earned ? 'travel' : 'orbit'}
        renderGlyph={(_color, size) => (
          <MaterialCommunityIcons name={METRIC_ICON[item.metric]} size={size} color={WHITE_GLYPH} />
        )}
        trailing={trailing}
        onPress={() => router.push(METRIC_ROUTE[item.metric])}
        accessibilityLabel={en.questBoard.openA11y(title, value, target, item.xp)}
      />
    );
  };

  const titleRow = (title: string, aside?: string) => (
    <View style={[styles.sectionRow, { marginHorizontal: inset }]}>
      <Text style={[styles.section, { color: colors.secondary }]} accessibilityRole="header">
        {title}
      </Text>
      {aside ? <Text style={[styles.aside, { color: colors.textFaint }]}>{aside}</Text> : null}
    </View>
  );

  return (
    <View style={styles.sections}>
      {titleRow(en.questBoard.weekTitle, en.questBoard.weekResets(formatTimeLeft(board.weekEndsAt - now)))}
      <View style={styles.list}>
        {board.weekly.map((item) =>
          row(item, colors.secondary, `${en.questBoard.weekly[item.id]?.hint ?? en.questBoard.metrics[item.metric]} · ${en.questBoard.reward(item.xp)}`),
        )}
      </View>

      {titleRow(en.questBoard.eventsTitle)}
      {board.events.length > 0 ? (
        <View style={styles.list}>
          {board.events.map((item) => {
            const when =
              item.progress.status === 'upcoming'
                ? en.questBoard.startsIn(formatTimeLeft(item.window.start - now))
                : en.questBoard.endsIn(formatTimeLeft(item.window.end - now));
            return row(item, colors.crystal, `${item.description || en.questBoard.metrics[item.metric]} · ${en.questBoard.reward(item.xp)} · ${when}`);
          })}
        </View>
      ) : (
        <Text style={[styles.note, { color: colors.textFaint, marginHorizontal: inset }]}>{en.questBoard.noEvents}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.md },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.sm,
    marginTop: space.sm,
  },
  section: { ...type.h2, fontSize: 13.5, lineHeight: 17, fontFamily: rpgFont.hud },
  aside: { ...type.caption, fontVariant: ['tabular-nums'] },
  list: { gap: space.md },
  claimed: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  claimedLabel: { fontFamily: rpgFont.hudMedium, fontSize: 13 },
  note: { ...type.caption },
});
