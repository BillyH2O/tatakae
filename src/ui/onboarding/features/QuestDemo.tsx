import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Campaign, CampaignCellState, CampaignDayResult, CampaignQuest } from '../../../domain/campaigns';
import {
  DEMO_CAMPAIGN_START,
  WINTER_ARC_DAYS,
  WINTER_ARC_TODAY,
  winterArcDemo,
  winterArcStats,
} from '../../../domain/onboardingDemo';
import { PRODUCT } from '../../../config/product';
import { addDays, isoWeekday } from '../../../domain/time/localDate';
import { en, formatDayShortWeekday } from '../../../i18n/en';
import { playCheckHaptic } from '../../../services/feedback';
import type { CampaignView } from '../../../services/campaignService';
import { CampaignHeroStatus } from '../../campaigns/CampaignHeroStatus';
import { CampaignQuestList } from '../../campaigns/CampaignQuestRows';
import { withAlpha } from '../../theme/color';
import { useTheme } from '../../theme/ThemeProvider';
import { rpgFont, space, type } from '../../theme/tokens';
import { useDemoClock, useDemoLoop } from './demoMotion';

const t = en.onboarding.features.quest;

/** The week's days get checked one by one up to today, then a beat, one quest per beat, and a pause on the won day. */
const DAY_MS = 420;
const LEAD_MS = 900;
const CHECK_MS = 850;
const HOLD_MS = 2800;
const FOCUS_TARGET = 25;
const CAMPAIGN_ID = 'demo-winter-arc';
/** A lone knight in a snowstorm, an ice citadel ahead: the Winter Arc's own art. */
const WINTER_ART = require('../../../../assets/images/onboarding/15-winter-arc.webp') as ImageSource;
/** Days shown in the strip: the week ending today, today on the right. */
const WEEK = 7;
/** The loop opens on the strip's first day: the days before it are already won. */
const FIRST_STEP = WINTER_ARC_TODAY - WEEK;
const DAY_DOT = 36;
const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
/** The last cards fade into the night: there are more quests than the screen holds. */
const FADE_HEIGHT = 130;
/** Room for about three and a half cards; the rest of the list hides under the fade. */
const LIST_HEIGHT = 300;

const QUESTS: readonly CampaignQuest[] = [
  { id: 'demo-wake', title: t.wake, icon: 'weather-sunset-up', kind: 'check' },
  { id: 'demo-read', title: t.read, icon: 'book-open-page-variant', kind: 'check' },
  { id: 'demo-focus', title: t.focusQuest, icon: 'timer-sand', kind: 'metric', metric: 'focus_minutes', target: FOCUS_TARGET },
  { id: 'demo-workout', title: t.workout, icon: 'dumbbell', kind: 'check' },
  { id: 'demo-shower', title: t.shower, icon: 'snowflake', kind: 'check' },
  { id: 'demo-journal', title: t.journal, icon: 'notebook-edit-outline', kind: 'metric', metric: 'journal_days', target: 1 },
];

/** Each quest's category, so a run can paint it in that category's colour (the stat it trains). */
const QUEST_CATEGORY: Record<string, string> = {
  'demo-wake': 'mind',
  'demo-read': 'learning',
  'demo-focus': 'work',
  'demo-workout': 'health',
  'demo-shower': 'home',
  'demo-journal': 'creativity',
};
const CATEGORY_COLOR = new Map<string, string>(PRODUCT.categories.fixed.map((category) => [category.id, category.color]));
const questColor = (quest: CampaignQuest) => CATEGORY_COLOR.get(QUEST_CATEGORY[quest.id] ?? '');

/** Played once: the week's days get checked up to today. */
const FILL_MS = (WINTER_ARC_TODAY - 1 - FIRST_STEP) * DAY_MS;
/** Played in a loop afterwards: today's quests only. */
const QUESTS_CYCLE_MS = LEAD_MS + (QUESTS.length - 1) * CHECK_MS + HOLD_MS;

/** Step of the run (see `winterArcDemo`): the week filling, then today's checks. */
function stepAt(fillMs: number, questsMs: number): number {
  if (fillMs < FILL_MS) return FIRST_STEP + Math.floor(fillMs / DAY_MS);
  if (questsMs < LEAD_MS) return WINTER_ARC_TODAY - 1;
  return WINTER_ARC_TODAY - 1 + Math.min(QUESTS.length, 1 + Math.floor((questsMs - LEAD_MS) / CHECK_MS));
}

function winterArc(color: string): Campaign {
  return {
    id: CAMPAIGN_ID,
    title: t.campaign,
    description: '',
    image: '',
    color,
    startDay: DEMO_CAMPAIGN_START,
    days: WINTER_ARC_DAYS,
    dayXp: 0,
    finishXp: 0,
    quests: [...QUESTS],
  };
}

/** The campaign's art, drawn behind the whole page. */
export function questDemoArt(): ImageSource {
  return WINTER_ART;
}

/** One day of the week strip: a check in a circle when won, a ring around today. */
function DayDot({ state, letter, today, color }: { state: CampaignCellState | null; letter: string; today: boolean; color: string }) {
  const { colors } = useTheme();
  const won = state === 'complete';
  const partial = state === 'partial';
  const missed = state === 'missed';
  return (
    <View style={styles.day}>
      <View
        style={[
          styles.dot,
          {
            backgroundColor: won ? withAlpha(color, 0.22) : withAlpha(colors.text, 0.05),
            borderColor: today ? colors.text : won ? withAlpha(color, 0.7) : withAlpha(colors.text, 0.16),
            borderWidth: today ? 1.5 : 1,
          },
          won && { boxShadow: `0 0 10px ${withAlpha(color, 0.45)}` },
        ]}
      >
        {won || partial ? (
          <MaterialCommunityIcons name="check" size={16} color={won ? color : withAlpha(color, 0.45)} />
        ) : missed ? (
          <MaterialCommunityIcons name="close" size={14} color={colors.textFaint} />
        ) : null}
      </View>
      <Text style={[styles.letter, { color: today ? colors.text : colors.textMuted }]}>{letter}</Text>
    </View>
  );
}

/**
 * Winter Arc: "Day 21 / 66", the week as a row of checks, then the long list of today's quests
 * fading into the night. The week's days get checked once, up to today; then only today's quests
 * play in a loop: checked one by one, today's circle lights up and the streak grows by one.
 * Tapping a quest to tick toggles it until the next loop.
 */
export function QuestDemo({
  reducedMotion,
  fill = false,
  categoryColors = false,
}: {
  reducedMotion: boolean;
  /** The list takes the room left and fades at its foot, instead of a fixed height. */
  fill?: boolean;
  /** Each quest in its category's colour instead of the campaign's one. */
  categoryColors?: boolean;
}) {
  const { palette, colors } = useTheme();
  const filled = useDemoClock(FILL_MS, { loop: false, reducedMotion });
  const { elapsed, round } = useDemoLoop(QUESTS_CYCLE_MS, { running: filled >= FILL_MS, reducedMotion });
  const [taps, setTaps] = useState<{ round: number; done: readonly (boolean | null)[] }>({ round: -1, done: [] });
  const frame = winterArcDemo(stepAt(filled, elapsed), QUESTS.length, taps.round === round ? taps.done : []);
  const stats = winterArcStats(frame.states);
  const color = palette.secondary;
  const today = addDays(DEMO_CAMPAIGN_START, frame.dayNumber - 1);
  const doneCount = frame.todayDone.filter(Boolean).length;
  const day: CampaignDayResult = {
    day: today,
    quests: QUESTS.map((quest, index) => {
      const done = frame.todayDone[index] ?? false;
      return { quest, done, value: quest.kind === 'metric' ? (done ? quest.target : 0) : null };
    }),
    done: doneCount,
    total: QUESTS.length,
    complete: doneCount === QUESTS.length,
  };
  const view: CampaignView = {
    campaign: winterArc(color),
    phase: 'running',
    dayNumber: frame.dayNumber,
    joinedOn: DEMO_CAMPAIGN_START,
    today: day,
    cells: [],
    summary: null,
    xpEarned: 0,
    keptQuestIds: [],
  };
  /** Index in `states` of each day of the strip: a fixed week, so the checks only ever fill in. */
  const week = Array.from({ length: WEEK }, (_, slot) => WINTER_ARC_TODAY - WEEK + slot);

  return (
    <View style={[styles.quest, fill && styles.flex]}>
      <View style={styles.hero}>
        <CampaignHeroStatus view={view} today={today} statusLine={false} />
      </View>
      <View style={styles.week} accessible accessibilityLabel={t.stats(stats.streak, stats.ratePercent)}>
        {week.map((index) => {
          const date = addDays(DEMO_CAMPAIGN_START, index);
          return (
            <DayDot
              key={date}
              state={frame.states[index] ?? null}
              letter={WEEKDAY_LETTERS[isoWeekday(date) - 1] ?? ''}
              today={index === WINTER_ARC_TODAY - 1}
              color={color}
            />
          );
        })}
      </View>
      <View style={styles.dateRow}>
        <Text style={[styles.date, { color: colors.text }]}>{`${formatDayShortWeekday(today)}.`}</Text>
        <Text style={[styles.stats, { color: colors.textMuted }]}>{t.stats(stats.streak, stats.ratePercent)}</Text>
      </View>
      <View style={[styles.list, fill && styles.listFill]}>
        <CampaignQuestList
          day={day}
          color={color}
          colorOf={categoryColors ? questColor : undefined}
          onPressQuest={(quest, done) => {
            if (quest.kind !== 'check') return;
            const index = QUESTS.findIndex((item) => item.id === quest.id);
            if (!done) playCheckHaptic();
            setTaps((current) => {
              const list = current.round === round ? [...current.done] : [];
              list[index] = !done;
              return { round, done: list };
            });
          }}
        />
        <LinearGradient
          pointerEvents="none"
          colors={[withAlpha(colors.abyss, 0), withAlpha(colors.abyss, 0.85), colors.abyss]}
          locations={fill ? [0, 0.5, 0.85] : [0, 0.6, 1]}
          style={[styles.fade, fill && styles.fadeFill]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  quest: { gap: space.md },
  // The status block carries the art banner's padding; on the page it lines up with the cards.
  hero: { marginHorizontal: -space.sm, marginVertical: -space.lg },
  week: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.xs },
  day: { alignItems: 'center', gap: 6 },
  dot: { width: DAY_DOT, height: DAY_DOT, borderRadius: DAY_DOT / 2, alignItems: 'center', justifyContent: 'center' },
  letter: { ...type.caption, fontFamily: rpgFont.hudMedium, fontSize: 11 },
  dateRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  date: { fontFamily: rpgFont.display, fontSize: 18, lineHeight: 22 },
  stats: { ...type.caption, fontFamily: rpgFont.hudMedium, fontVariant: ['tabular-nums'] },
  list: { height: LIST_HEIGHT, overflow: 'hidden' },
  flex: { flex: 1 },
  listFill: { height: undefined, flex: 1, minHeight: 160 },
  fadeFill: { height: 190 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE_HEIGHT },
});
