import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import type { SqlDb } from '../../../db/SqlDb';
import { reminderTimeAt } from '../../../domain/onboardingPlan';
import { breakMinutes, countFocus, nextBreakKind } from '../../../domain/timer/pomodoroCycle';
import { useDb } from '../../../hooks/useDb';
import { useQuery } from '../../../hooks/useQuery';
import { useSingleFlight } from '../../../hooks/useSingleFlight';
import { en, formatDuration, formatTimeOfDay } from '../../../i18n/en';
import { systemClock } from '../../../services/clock';
import { answerFirstFightReminder, pendingFirstFightReminder } from '../../../services/onboardingV2Service';
import { getPomodoroCycle, startCycleBreak } from '../../../services/pomodoroService';
import {
  completeQuestOfSession,
  dismissSummary,
  loadSessionSummary,
  rateSession,
  startBreak,
} from '../../../services/sessionService';
import { getTimerSettings } from '../../../services/settingsService';
import { Button } from '../../../ui/components/Button';
import { HolographicGameButton } from '../../../ui/components/HolographicGameButton';
import { ChronoDial } from '../../../ui/focus/running/ChronoDial';
import { chronoGlow, chronoLine, ChronoReadouts, OrnamentLabel, StarDivider } from '../../../ui/focus/running/ChronoParts';
import { CycleBubbles } from '../../../ui/focus/running/CycleBubbles';
import { withAlpha } from '../../../ui/theme/color';
import { useTheme } from '../../../ui/theme/ThemeProvider';
import { rpgFont, space, touch, type } from '../../../ui/theme/tokens';

const RATINGS = Array.from({ length: PRODUCT.timer.ratingMax }, (_, index) => index + 1);
const DIAL_MAX = 250;

/** End of a session: the time won on a glowing dial, XP, quest, cycle progress, rating, next step. */
export default function SessionSummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const router = useRouter();
  const { colors: theme, palette } = useTheme();
  const [busy, run] = useSingleFlight();
  const [hero, setHero] = useState({ width: 0, height: 0 });

  const fetcher = useCallback((conn: SqlDb) => (id ? loadSessionSummary(conn, id) : Promise.resolve(null)), [id]);
  const { data: summary, loading } = useQuery(['sessions', 'quests'], fetcher);
  const settings = useQuery(['settings'], getTimerSettings).data;
  const cycle = useQuery(['sessions'], getPomodoroCycle).data ?? null;
  /** The onboarding's "same time tomorrow?", still unanswered: offered on a won fight only. */
  const reminderOffer = useQuery(['quests'], pendingFirstFightReminder).data ?? null;
  const [reminderAnswered, setReminderAnswered] = useState(false);

  // Back to the Pomodoro screen, not the quest list: the next session or break starts from there.
  const close = () =>
    run(async () => {
      await dismissSummary(db);
      router.replace('/focus' as Href);
    });

  const takeBreak = () =>
    run(async () => {
      const minutes = settings?.defaultBreakMin ?? PRODUCT.timer.defaultBreakMin;
      await startBreak(db, systemClock, minutes * 60);
      router.replace('/focus' as Href);
    });

  const takeCycleBreak = (sessionId: string) =>
    run(async () => {
      await startCycleBreak(db, systemClock, sessionId);
      router.replace('/focus' as Href);
    });

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={[styles.muted, { color: theme.textMuted }]}>…</Text>
      </View>
    );
  }

  if (!summary) {
    return (
      <View style={styles.center}>
        <Text style={[styles.muted, { color: theme.textMuted }]}>{en.focus.summary.notFound}</Text>
        <Button label={en.focus.summary.close} variant="ghost" onPress={() => void close()} />
      </View>
    );
  }

  const { session, quest } = summary;
  const completed = session.status === 'completed';
  const focusedSec = session.focusedSec ?? 0;
  const defaultBreakMin = settings?.defaultBreakMin ?? PRODUCT.timer.defaultBreakMin;
  // Preview of what the cycle will count: only a round that ran to its end is a pomodoro.
  const cycleAfter =
    cycle && cycle.currentSessionId === session.id ? countFocus(cycle, session.id, completed) : null;
  const cycleBreak = cycleAfter ? nextBreakKind(cycleAfter) : null;
  // A stopped countdown lights the share it reached; anything that ran to its end lights the full ring.
  const reached =
    !completed && session.plannedSec ? Math.min(1, focusedSec / session.plannedSec) : null;
  // The dial gives way to everything else so the whole summary fits without scrolling.
  const dialSize = Math.min(DIAL_MAX, hero.width, hero.height);
  const line = chronoLine(palette);
  const glow = chronoGlow(palette, 'focus');

  const readouts: { label: string; value: string }[] = [
    { label: en.focus.summary.started, value: formatTimeOfDay(session.startedAt) },
    { label: en.focus.summary.ended, value: session.endedAt ? formatTimeOfDay(session.endedAt) : '—' },
  ];
  if (session.plannedSec) readouts.push({ label: en.focus.summary.planned, value: formatDuration(session.plannedSec) });

  const startedAt = new Date(session.startedAt);
  const reminderTime = reminderTimeAt(startedAt.getHours(), startedAt.getMinutes());
  const showReminder = completed && reminderOffer !== null && !reminderAnswered;
  const answerReminder = (time: string | null) =>
    run(async () => {
      setReminderAnswered(true);
      await answerFirstFightReminder(db, systemClock, time);
    });

  const breakAction = cycleAfter && cycleBreak
    ? {
        label:
          cycleBreak === 'long'
            ? en.focus.summary.longBreak(breakMinutes(cycleAfter.plan, 'long'))
            : en.focus.summary.takeBreak(breakMinutes(cycleAfter.plan, 'short')),
        onPress: () => void takeCycleBreak(session.id),
      }
    : { label: en.focus.summary.takeBreak(defaultBreakMin), onPress: () => void takeBreak() };

  return (
    <View style={styles.root}>
      <OrnamentLabel label={completed ? en.focus.summary.completeTitle : en.focus.summary.savedTitle} />

      <View
        style={styles.hero}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setHero({ width, height });
        }}
      >
        {dialSize > 0 ? (
          <ChronoDial size={dialSize} progress={reached === null ? null : 1 - reached} paused={!completed}>
            <Text style={[styles.caption, { color: completed ? theme.textMuted : line }]} numberOfLines={1}>
              {completed ? en.focus.summary.focused : en.focus.summary.stoppedEarly}
            </Text>
            <Text
              style={[styles.figure, { color: theme.text, textShadowColor: withAlpha(glow, 0.7) }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.1}
            >
              {formatDuration(focusedSec)}
            </Text>
            <StarDivider width={dialSize * 0.4} />
            <View style={[styles.xp, { borderColor: withAlpha(line, 0.5), backgroundColor: withAlpha(line, 0.14) }]}>
              <MaterialCommunityIcons name="star-four-points" size={12} color={line} />
              <Text style={[styles.xpText, { color: theme.text }]}>{en.focus.summary.xp(summary.xpEarned)}</Text>
            </View>
          </ChronoDial>
        ) : null}
      </View>

      {cycleAfter ? (
        <CycleBubbles
          rounds={cycleAfter.plan.rounds}
          done={cycleAfter.done}
          current={null}
          label={
            completed
              ? en.focus.summary.cycleDone(cycleAfter.done, cycleAfter.plan.rounds)
              : en.focus.summary.cycleNotCounted
          }
        />
      ) : null}

      <ChronoReadouts items={readouts} />

      {quest ? (
        <View
          style={[
            styles.card,
            styles.questRow,
            { borderColor: withAlpha(line, 0.28), backgroundColor: withAlpha(palette.abyss, 0.5) },
          ]}
        >
          <MaterialCommunityIcons
            name={quest.completable ? 'sword-cross' : 'check-decagram'}
            size={20}
            color={quest.completable ? line : theme.score.good}
          />
          <View style={styles.questCopy}>
            <Text style={[styles.cardLabel, { color: theme.textMuted }]}>{en.focus.summary.questLabel}</Text>
            <Text style={[styles.questTitle, { color: theme.text }]} numberOfLines={1}>
              {quest.title}
            </Text>
          </View>
          {quest.completable ? (
            <Pressable
              onPress={() => void run(async () => void (await completeQuestOfSession(db, systemClock, session.id)))}
              disabled={busy}
              style={({ pressed }) => [
                styles.questDone,
                { borderColor: line, backgroundColor: withAlpha(line, pressed ? 0.3 : 0.16) },
              ]}
              accessibilityRole="button"
              accessibilityLabel={en.focus.summary.completeQuest}
            >
              <MaterialCommunityIcons name="check" size={16} color={theme.text} />
              <Text style={[styles.questDoneText, { color: theme.text }]}>{en.focus.summary.completeQuestShort}</Text>
            </Pressable>
          ) : (
            <Text style={[styles.questDoneText, { color: theme.score.good }]}>{en.focus.summary.questCompleted}</Text>
          )}
        </View>
      ) : null}

      {showReminder ? (
        <View style={[styles.card, styles.reminder, { borderColor: withAlpha(line, 0.5), backgroundColor: withAlpha(palette.abyss, 0.6) }]}>
          <MaterialCommunityIcons name="bell-ring-outline" size={24} color={line} />
          <View style={styles.questCopy}>
            <Text style={[styles.cardTitle, styles.left, { color: theme.text }]}>{en.focus.summary.firstReminder.title}</Text>
            <Text style={[styles.reminderLine, { color: theme.textMuted }]}>{en.focus.summary.firstReminder.line(reminderTime)}</Text>
          </View>
          <View style={styles.reminderActions}>
            <Pressable
              onPress={() => void answerReminder(reminderTime)}
              disabled={busy}
              style={({ pressed }) => [styles.questDone, { borderColor: line, backgroundColor: withAlpha(line, pressed ? 0.3 : 0.16) }]}
              accessibilityRole="button"
            >
              <Text style={[styles.questDoneText, { color: theme.text }]}>{en.focus.summary.firstReminder.allow}</Text>
            </Pressable>
            <Pressable onPress={() => void answerReminder(null)} disabled={busy} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.cardLabel, { color: theme.textMuted }]}>{en.focus.summary.firstReminder.later}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
      <View style={[styles.card, { borderColor: withAlpha(line, 0.28), backgroundColor: withAlpha(palette.abyss, 0.5) }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>
          {en.focus.summary.ratingTitle}
          <Text style={{ color: theme.textFaint }}> · {en.focus.summary.ratingOptional}</Text>
        </Text>
        <View style={styles.stars}>
          {RATINGS.map((value) => {
            const filled = summary.rating !== null && value <= summary.rating;
            return (
              <Pressable
                key={value}
                onPress={() => void run(() => rateSession(db, systemClock, session.id, value))}
                style={({ pressed }) => [styles.star, pressed && styles.pressed]}
                accessibilityRole="button"
                aria-selected={summary.rating === value}
                accessibilityLabel={en.focus.summary.ratingA11y(value, PRODUCT.timer.ratingMax)}
              >
                <MaterialCommunityIcons
                  name={filled ? 'star-four-points' : 'star-four-points-outline'}
                  size={28}
                  color={filled ? line : theme.textFaint}
                  style={filled ? { textShadowColor: withAlpha(line, 0.8), textShadowRadius: 10 } : undefined}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
      )}

      <View style={styles.actions}>
        <View>
          <HolographicGameButton
            fullWidth
            tone="active"
            label={breakAction.label}
            disabled={busy}
            onPress={breakAction.onPress}
          />
        </View>
        {/* Same holographic frame as the break, in the danger red: closing ends the cycle here. */}
        <View>
          <HolographicGameButton
            fullWidth
            tone="danger"
            label={en.focus.summary.close}
            accessibilityLabel={en.focus.summary.close}
            disabled={busy}
            onPress={() => void close()}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.lg },
  muted: { ...type.body },
  root: { flex: 1, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.md, gap: space.lg },
  hero: { flex: 1, minHeight: 150, alignItems: 'center', justifyContent: 'center' },
  caption: { fontFamily: rpgFont.display, fontSize: 16, lineHeight: 20 },
  figure: {
    fontFamily: rpgFont.button,
    fontSize: 32,
    lineHeight: 40,
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  xp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 6,
  },
  xpText: { fontFamily: rpgFont.button, fontSize: 13 },
  card: { borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 4 },
  cardTitle: { fontFamily: rpgFont.display, fontSize: 17, lineHeight: 22, textAlign: 'center' },
  cardLabel: { fontFamily: rpgFont.hud, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase' },
  questRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  questCopy: { flex: 1 },
  questTitle: { fontFamily: rpgFont.display, fontSize: 18, lineHeight: 22 },
  reminder: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  reminderActions: { alignItems: 'center', gap: space.xs },
  reminderLine: { ...type.caption },
  left: { textAlign: 'left' },
  questDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    minHeight: 36,
  },
  questDoneText: { fontFamily: rpgFont.hudMedium, fontSize: 13 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: space.xs },
  star: { minWidth: touch.min, minHeight: touch.min, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.9 }] },
  // Stacked, full width: two framed buttons side by side would clip the labels.
  actions: { gap: space.sm },
});
