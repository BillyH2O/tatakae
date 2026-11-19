import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DisciplineResult } from '../../domain/discipline';
import { resolveHabitStyle } from '../../domain/habitStyle';
import { playerRank } from '../../domain/onboardingV5';
import type { QuestRow } from '../../domain/quests';
import { useWeeklyQuestCount } from '../../hooks/useQuestBoard';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { en, formatDuration } from '../../i18n/en';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { LevelXpBar } from '../components/LevelXpBar';
import { TabIcon } from '../components/TabIcon';
import { OrnateRule, RankGem, SystemWindow, useSystemPaint } from '../onboarding/v5/SystemUi';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { homeHud, rpgFont, space } from '../theme/tokens';
import { tourAnchorRef } from '../tour/tourAnchors';
import { HomeScreenToolbar } from './HomeScreenToolbar';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
const t = en.home.display;

export interface HomeSystemLevel {
  level: number;
  levelProgress: number;
  xpIntoLevel: number;
  xpForNext: number;
}

interface Props {
  name: string;
  whySlogan: string;
  nextQuest: QuestRow | null | undefined;
  focusSec: number | undefined;
  streakDays: number | undefined;
  discipline: DisciplineResult | null | undefined;
  level: HomeSystemLevel | undefined;
  active: unknown;
  soundOn: boolean;
  onToggleSound: () => void;
  onToggleDisplay: () => void;
}

/** One record of the window's bottom row: gold icon, value, short label; taps open its screen. */
function SystemStat({ icon, label, value, a11y, onPress }: { icon: IconName; label: string; value: string; a11y?: string; onPress: () => void }) {
  const { colors } = useTheme();
  const paint = useSystemPaint();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? `${label}: ${value}`}
      style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={18} color={paint.ornament} />
      <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Home drawn in the onboarding's System art direction. Like the classic Home, the middle of the
 * screen stays clear so the realm's video plays through: the Player's identity (rank gem, level,
 * XP) sits on the art at the top, one translucent System window holds the daily quest, the "why"
 * and the records at the bottom, above the start button.
 */
export function HomeSystemBody({
  name,
  whySlogan,
  nextQuest,
  focusSec,
  streakDays,
  discipline,
  level,
  active,
  soundOn,
  onToggleSound,
  onToggleDisplay,
}: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const paint = useSystemPaint();
  const reducedMotion = useReducedMotion();
  const weekly = useWeeklyQuestCount();
  const loading = '…';

  const rank = level ? playerRank(level.level) : null;
  const score = discipline?.score == null ? null : Math.floor(discipline.score);
  const item = nextQuest ? (nextQuest.kind === 'habit' ? nextQuest.habit : nextQuest.task) : null;
  const look = item ? resolveHabitStyle(item) : null;
  const minutes = item && item.tracking.method === 'duration' ? item.tracking.target : null;
  const why = whySlogan.trim() ? whySlogan.trim() : en.home.why.placeholder;

  return (
    <View style={styles.page}>
      <View style={styles.top}>
        <View style={styles.identity}>
          <RankGem rank={rank} size={56} />
          <View style={styles.identityText}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
              {en.home.hello(name)}
            </Text>
            <Text style={[styles.level, { color: withAlpha(colors.text, 0.85) }]} numberOfLines={1}>
              {level ? `${t.level(level.level)} · ${t.xp(level.xpIntoLevel, level.xpForNext)}` : loading}
            </Text>
            <LevelXpBar progress={level?.levelProgress ?? 0} />
          </View>
        </View>
        <HomeScreenToolbar soundOn={soundOn} onToggleSound={onToggleSound} systemView onToggleDisplay={onToggleDisplay} />
      </View>

      <View style={styles.bottom}>
        <View ref={tourAnchorRef('quest')} collapsable={false}>
          <SystemWindow plate={t.questPlate} reducedMotion={reducedMotion} translucent>
            {item && look ? (
              <Pressable
                onPress={() => router.push('/quests' as Href)}
                accessibilityRole="button"
                accessibilityLabel={en.home.nextQuest.a11y(item.title)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <MaterialCommunityIcons name={look.icon as IconName} size={20} color={colors.text} />
                <Text style={[styles.quest, { color: colors.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                {minutes !== null ? (
                  <Text style={[styles.minutes, { color: paint.ornament }]}>{en.home.nextQuest.minutes(minutes)}</Text>
                ) : null}
              </Pressable>
            ) : (
              <Text style={[styles.empty, { color: colors.textFaint }]}>{t.noQuest}</Text>
            )}
            <Pressable
              onPress={() => router.push('/mon-pourquoi' as Href)}
              accessibilityRole="button"
              accessibilityLabel={en.home.why.openA11y(why)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <MaterialCommunityIcons name="bullseye-arrow" size={18} color={paint.ornament} />
              <Text style={[styles.why, { color: withAlpha(colors.text, 0.9) }]} numberOfLines={1}>
                {why}
              </Text>
            </Pressable>
            <OrnateRule />
            <View style={styles.stats}>
              <SystemStat
                icon="timer-sand"
                label={en.home.todayFocus.short}
                value={focusSec === undefined ? loading : formatDuration(focusSec)}
                a11y={focusSec === undefined ? undefined : en.home.todayFocus.a11y(formatDuration(focusSec))}
                onPress={() => router.push('/stats')}
              />
              <SystemStat
                icon="fire"
                label={en.home.streak.label}
                value={streakDays === undefined ? loading : en.home.streak.days(streakDays)}
                a11y={streakDays === undefined ? undefined : en.home.streak.a11y(streakDays)}
                onPress={() => router.push({ pathname: '/stats', params: { mode: 'habits' } })}
              />
              <SystemStat
                icon="sword-cross"
                label={en.home.weeklyQuests.short}
                value={weekly ? en.home.weeklyQuests.value(weekly.done, weekly.total) : loading}
                a11y={weekly ? en.home.weeklyQuests.a11y(weekly.done, weekly.total) : undefined}
                onPress={() => router.push('/quest-board')}
              />
              <SystemStat
                icon="radar"
                label={t.discipline}
                value={score === null ? '—' : String(score)}
                a11y={score === null ? en.discipline.noScore : en.discipline.scoreA11y(score)}
                onPress={() => router.push('/stats')}
              />
            </View>
          </SystemWindow>
        </View>

        <View ref={tourAnchorRef('start')} collapsable={false}>
          <HolographicGameButton
            fullWidth
            tone="active"
            scheme="deep"
            edgeLight
            trailing={<TabIcon name="aventure" size={28} color={colors.text} />}
            label={active ? en.home.resumeSession : en.home.startFocus}
            accessibilityLabel={active ? en.home.resumeSession : en.home.startFocus}
            disabled={active === undefined}
            onPress={() => router.push('/training')}
          />
        </View>
      </View>
    </View>
  );
}

const SHADOW = {
  textShadowColor: 'rgba(0, 0, 0, 0.9)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 10,
} as const;

const styles = StyleSheet.create({
  page: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: homeHud.margin,
    paddingTop: space.sm,
    paddingBottom: space.md,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  identityText: { flex: 1, minWidth: 0, gap: 4 },
  name: { fontFamily: font.button, fontSize: 22, ...SHADOW },
  level: { fontFamily: rpgFont.hud, fontSize: 13, ...SHADOW },
  bottom: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 30 },
  quest: { flex: 1, fontFamily: font.button, fontSize: 16 },
  minutes: { fontFamily: font.button, fontSize: 14 },
  why: { flex: 1, fontFamily: rpgFont.hud, fontSize: 14, fontStyle: 'italic' },
  empty: { fontFamily: rpgFont.hud, fontSize: 14, textAlign: 'center' },
  stats: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: font.button, fontSize: 15 },
  statLabel: { fontFamily: rpgFont.hud, fontSize: 11 },
  pressed: { opacity: 0.8 },
});
