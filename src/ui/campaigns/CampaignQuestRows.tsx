import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CampaignDayResult, CampaignQuest } from '../../domain/campaigns';
import type { QuestMetric } from '../../domain/questBoard';
import { useDb } from '../../hooks/useDb';
import { en } from '../../i18n/en';
import { toggleCampaignQuest } from '../../services/campaignService';
import { systemClock } from '../../services/clock';
import { playCheckHaptic } from '../../services/feedback';
import { DayCardSteps, JournalDayCard } from '../journal/JournalDayCard';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const WHITE_GLYPH = '#FFFFFF';
const t = en.campaigns;

/** Where to go to move a measured quest forward. */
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

/**
 * Today's quests of one campaign: a quest to tick toggles on touch, a measured one shows its count
 * and opens the screen that moves it (the timer, the journal…). Only measured quests carry a
 * subtitle; the check circle already says "tick it". Pending cards stay still, a done one lights up.
 */
export function CampaignQuestRows({
  campaignId,
  color,
  day,
}: {
  campaignId: string;
  color: string;
  day: CampaignDayResult;
}) {
  const db = useDb();
  const router = useRouter();
  return (
    <CampaignQuestList
      day={day}
      color={color}
      onPressQuest={(quest, done) => {
        if (quest.kind === 'metric') {
          router.push(METRIC_ROUTE[quest.metric]);
          return;
        }
        if (!done) playCheckHaptic();
        void toggleCampaignQuest(db, systemClock, campaignId, quest.id);
      }}
    />
  );
}

/** The cards themselves, driven by props (onboarding demo). */
export function CampaignQuestList({
  day,
  color,
  colorOf,
  onPressQuest,
}: {
  day: CampaignDayResult;
  color: string;
  /** A colour per quest (its category's); the campaign's `color` otherwise. */
  colorOf?: (quest: CampaignQuest) => string | undefined;
  onPressQuest: (quest: CampaignQuest, done: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.list}>
      {day.quests.map(({ quest, done, value }) => {
        const tint = colorOf?.(quest) ?? color;
        const glyph = (MaterialCommunityIcons.glyphMap[quest.icon as IconName] !== undefined
          ? quest.icon
          : 'star-four-points-outline') as IconName;
        const subtitle =
          quest.kind === 'check'
            ? undefined
            : t.metricHint(en.questBoard.metrics[quest.metric], value ?? 0, quest.target);
        const trailing =
          quest.kind === 'check' ? (
            <MaterialCommunityIcons
              name={done ? 'check-circle' : 'checkbox-blank-circle-outline'}
              size={26}
              color={done ? tint : colors.textMuted}
            />
          ) : done ? (
            <MaterialCommunityIcons name="check-decagram" size={22} color={tint} />
          ) : (
            <DayCardSteps label={`${value ?? 0}/${quest.target}`} color={(value ?? 0) > 0 ? tint : colors.textMuted} />
          );
        return (
          <JournalDayCard
            key={quest.id}
            title={quest.title}
            subtitle={subtitle}
            subtitleColor={done ? colors.textFaint : colors.textMuted}
            tint={tint}
            finished={done}
            effect={done ? 'travel' : 'off'}
            renderGlyph={(_tone, size) => <MaterialCommunityIcons name={glyph} size={size} color={WHITE_GLYPH} />}
            trailing={trailing}
            onPress={() => onPressQuest(quest, done)}
            accessibilityLabel={t.questA11y(quest.title, done)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
});
