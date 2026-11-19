import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, type ImageSource } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { CampaignDayResult, CampaignQuest } from '../../../domain/campaigns';
import type { FightId, FoeId, HeroClassId } from '../../../domain/onboardingPlan';
import { formatCountdown, msUntilMidnight, playerRank } from '../../../domain/onboardingV5';
import { toLocalDate } from '../../../domain/time/localDate';
import type { IsoWeekday } from '../../../domain/types';
import { en } from '../../../i18n/en';
import { playCheckHaptic, playSealHaptic } from '../../../services/feedback';
import { playUiEffect } from '../../audio/playUiEffect';
import { CampaignQuestList } from '../../campaigns/CampaignQuestRows';
import { HolographicGameButton } from '../../components/HolographicGameButton';
import { LevelXpBar } from '../../components/LevelXpBar';
import { withAlpha } from '../../theme/color';
import { font } from '../../theme/fonts';
import { useTheme } from '../../theme/ThemeProvider';
import { rpg, rpgFont, space, type } from '../../theme/tokens';
import { CLASS_ICON, FOE_ICON } from '../onboardingIcons';
import { BattleRadar } from '../OnboardingV3';
import { OrnatePlate, OrnateRule, RankGem, Star, StarRain, SystemWindow, useSystemPaint } from './SystemUi';

const t = en.onboardingV5;
const native = Platform.OS !== 'web';

// ---- The call ----

/** "You have been chosen": the System's first window, with two buttons that both say Accept. */
export function CallStep({ onAccept, reducedMotion }: { onAccept: () => void; reducedMotion: boolean }) {
  const { colors } = useTheme();
  const paint = useSystemPaint();
  useEffect(() => {
    playUiEffect('popup');
    playSealHaptic();
  }, []);
  return (
    <View style={styles.centred}>
      <SystemWindow plate={t.call.plate} reducedMotion={reducedMotion}>
        <View style={styles.callStar}>
          <Star size={30} color={paint.starGlow} glow={withAlpha(paint.starGlow, 0.8)} />
        </View>
        <Text style={[styles.callTitle, { color: colors.text }]} accessibilityRole="header">
          {t.call.title}
        </Text>
        {t.call.lines.map((line) => (
          <Text key={line} style={[styles.callLine, { color: colors.textMuted }]}>
            {line}
          </Text>
        ))}
        <OrnateRule />
        <Text style={[styles.callQuestion, { color: colors.text }]}>{t.call.question}</Text>
        <View style={styles.accept}>
          <HolographicGameButton label={t.call.accept} onPress={onAccept} fullWidth tone="active" scheme="deep" edgeLight />
          <HolographicGameButton label={t.call.accept} onPress={onAccept} fullWidth tone="active" scheme="deep" />
        </View>
        <Text style={[styles.hint, { color: colors.textFaint }]}>{t.call.hint}</Text>
      </SystemWindow>
    </View>
  );
}

// ---- Status ----

function InfoRow({ label, value, icon }: { label: string; value: string; icon: ImageSource }) {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Image source={icon} style={styles.infoIcon} contentFit="contain" />
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

/** The Player's status window: a sealed rank, level 0, class, weakness and where training leads. */
export function StatusStep({
  name,
  heroClass,
  foe,
  fights,
  restDays,
  saved,
  error,
  reducedMotion,
}: {
  name: string;
  heroClass: HeroClassId;
  foe: FoeId | null;
  fights: readonly FightId[];
  restDays: readonly IsoWeekday[];
  saved: boolean;
  error: string | null;
  reducedMotion: boolean;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <SystemWindow plate={t.status.plate} reducedMotion={reducedMotion}>
      <View style={styles.statusTop}>
        <RankGem rank={null} />
        <View style={styles.statusId}>
          <Text style={[styles.statusName, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
            {name}
          </Text>
          <Text style={[styles.statusLevel, { color: colors.textMuted }]}>{`${t.status.level(0)} · ${t.status.unawakened}`}</Text>
          <LevelXpBar progress={0} />
        </View>
      </View>
      <OrnateRule />
      <InfoRow label={t.status.classLabel} value={t.status.classNames[heroClass]} icon={CLASS_ICON[heroClass]} />
      {foe ? <InfoRow label={t.status.weaknessLabel} value={en.onboarding.foe.options[foe]} icon={FOE_ICON[foe]} /> : null}
      <OrnateRule />
      <View style={styles.growth}>
        <BattleRadar fights={fights} restDays={restDays} size={Math.min(150, width - space.xl * 5)} />
      </View>
      {error ? (
        <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>
      ) : !saved ? (
        <Text style={[styles.caption, { color: colors.textFaint }]}>{t.status.saving}</Text>
      ) : null}
    </SystemWindow>
  );
}

// ---- The daily quest ----

/** The time left before the daily quest resets, ticking every second. */
function useCountdown(): string {
  const [left, setLeft] = useState(() => msUntilMidnight(new Date()));
  useEffect(() => {
    const id = setInterval(() => setLeft(msUntilMidnight(new Date())), 1000);
    return () => clearInterval(id);
  }, []);
  return formatCountdown(left);
}

/**
 * "Daily quest — Player preparation": the real quest rows, the time left before the reset, the
 * penalty. Ticking any quest (the first one can be done right now) awakens the player.
 */
export function DailyQuestStep({
  quests,
  onCompleted,
  reducedMotion,
}: {
  quests: readonly CampaignQuest[];
  onCompleted: () => void;
  reducedMotion: boolean;
}) {
  const { colors, palette } = useTheme();
  const countdown = useCountdown();
  const [done, setDone] = useState<readonly string[]>([]);
  const [today] = useState(() => toLocalDate(Date.now()));
  const day: CampaignDayResult = {
    day: today,
    quests: quests.map((quest) => {
      const isDone = done.includes(quest.id);
      return { quest, done: isDone, value: quest.kind === 'metric' ? 0 : null };
    }),
    done: done.length,
    total: quests.length,
    complete: done.length === quests.length,
  };

  return (
    <SystemWindow plate={t.daily.plate} reducedMotion={reducedMotion}>
      <Text style={[styles.dailyTitle, { color: colors.text }]} accessibilityRole="header">
        {t.daily.title}
      </Text>
      <View style={styles.countdown}>
        <MaterialCommunityIcons name="timer-sand" size={16} color={colors.textMuted} />
        <Text style={[styles.countdownLabel, { color: colors.textMuted }]}>{t.daily.resets}</Text>
        <Text style={[styles.countdownValue, { color: colors.text }]}>{countdown}</Text>
      </View>
      <CampaignQuestList
        day={day}
        color={palette.secondary}
        onPressQuest={(quest, wasDone) => {
          if (quest.kind !== 'check' || wasDone || done.length > 0) return;
          playCheckHaptic();
          setDone([quest.id]);
          onCompleted();
        }}
      />
      <Text style={[styles.instruction, { color: colors.text }]}>{t.daily.instruction}</Text>
      <Text style={[styles.penalty, { color: rpg.alert }]}>{t.daily.penalty}</Text>
    </SystemWindow>
  );
}

// ---- The awakening ----

/** Level 0 → 1: the rank breaks its seal, rings of light, stars falling over the page. */
export function LevelUpStep({ passUnlocked, reducedMotion }: { passUnlocked: boolean; reducedMotion: boolean }) {
  const { colors } = useTheme();
  const paint = useSystemPaint();
  const { height } = useWindowDimensions();
  const [reveal] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const [ring] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const rank = playerRank(1) ?? 'E';

  useEffect(() => {
    playUiEffect('unlock');
    playSealHaptic();
    if (reducedMotion) return;
    Animated.parallel([
      Animated.spring(reveal, { toValue: 1, friction: 5, tension: 70, delay: 250, useNativeDriver: native }),
      Animated.timing(ring, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
    ]).start();
  }, [reveal, ring, reducedMotion]);

  return (
    <View style={styles.levelUp}>
      <StarRain height={height} reducedMotion={reducedMotion} />
      <OrnatePlate label={t.levelUp.plate} />
      <View style={styles.burst}>
        <Animated.View
          style={[
            styles.ring,
            {
              borderColor: paint.starGlow,
              opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.2] }) }],
            },
          ]}
        />
        <Animated.View style={{ opacity: reveal, transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
          <RankGem rank={rank} size={112} />
        </Animated.View>
      </View>
      <Text style={[styles.levelUpTitle, { color: colors.text, textShadowColor: withAlpha(paint.starGlow, 0.85) }]} accessibilityRole="header">
        {t.levelUp.title.toUpperCase()}
      </Text>
      <Text style={[styles.levels, { color: paint.ornament }]}>{t.levelUp.levels}</Text>
      <Text style={[styles.rankLine, { color: colors.text }]}>{t.levelUp.rank(rank)}</Text>
      <Text style={[styles.ladder, { color: colors.textMuted }]}>{t.levelUp.ladder}</Text>
      <Text style={[styles.levelLine, { color: colors.textMuted }]}>{t.levelUp.line}</Text>
      {passUnlocked ? (
        <View style={[styles.passChip, { borderColor: withAlpha(colors.crystal, 0.6), backgroundColor: withAlpha(colors.crystal, 0.1) }]}>
          <Star size={10} color={colors.crystal} />
          <Text style={[styles.passText, { color: colors.crystal }]}>{t.levelUp.pass}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centred: { flex: 1, justifyContent: 'center' },
  callStar: { alignItems: 'center', marginTop: space.xs },
  callTitle: { fontFamily: font.title, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  callLine: { ...type.body, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  callQuestion: { fontFamily: font.titleMedium, fontSize: 22, lineHeight: 28, textAlign: 'center' },
  accept: { gap: space.sm },
  hint: { ...type.caption, textAlign: 'center', fontStyle: 'italic' },

  statusTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  statusId: { flex: 1, gap: 4 },
  statusName: { fontFamily: font.title, fontSize: 30, lineHeight: 34 },
  statusLevel: { fontFamily: rpgFont.hudMedium, fontSize: 13 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  infoIcon: { width: 30, height: 30 },
  infoLabel: { fontFamily: rpgFont.hud, fontSize: 13, width: 78 },
  infoValue: { flex: 1, fontFamily: font.titleMedium, fontSize: 19, lineHeight: 22 },
  growth: { alignItems: 'center', gap: space.xs },
  caption: { ...type.caption, textAlign: 'center' },

  dailyTitle: { fontFamily: font.title, fontSize: 30, lineHeight: 34, textAlign: 'center' },
  countdown: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  countdownLabel: { fontFamily: rpgFont.hud, fontSize: 13 },
  countdownValue: { fontFamily: font.button, fontSize: 16, fontVariant: ['tabular-nums'], letterSpacing: 1 },
  instruction: { fontFamily: font.titleMedium, fontSize: 19, lineHeight: 24, textAlign: 'center' },
  penalty: { ...type.caption, textAlign: 'center', letterSpacing: 0.3 },

  levelUp: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  burst: { width: 200, height: 170, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 110, height: 110, borderRadius: 55, borderWidth: 1.5 },
  levelUpTitle: { fontFamily: font.button, fontSize: 40, letterSpacing: 5, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 18 },
  levels: { fontFamily: font.button, fontSize: 15, letterSpacing: 1.5 },
  rankLine: { fontFamily: font.title, fontSize: 26, lineHeight: 30 },
  ladder: { fontFamily: font.button, fontSize: 12, letterSpacing: 2 },
  levelLine: { ...type.body, fontSize: 16, lineHeight: 23, textAlign: 'center', maxWidth: 320 },
  passChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: space.md, paddingVertical: 6, marginTop: space.xs },
  passText: { fontFamily: font.button, fontSize: 12, letterSpacing: 1.6 },
});
