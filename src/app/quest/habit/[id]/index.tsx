import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { PRODUCT } from '../../../../config/product';
import { listHabitFocusSessions } from '../../../../db/repositories';
import { checklistFlags, encodeChecklistProgress, trackingUnits } from '../../../../domain/tracking';
import { toLocalDate } from '../../../../domain/time/localDate';
import { useDb } from '../../../../hooks/useDb';
import { useQuery } from '../../../../hooks/useQuery';
import { useSingleFlight } from '../../../../hooks/useSingleFlight';
import { useToday } from '../../../../hooks/useToday';
import { en, formatDayShort, formatDuration, formatTimeOfDay } from '../../../../i18n/en';
import { systemClock } from '../../../../services/clock';
import { getHabit, listOccurrencesForHabit, setHabitDayProgress } from '../../../../services/questService';
import { QuestDetailActions, QuestDetailHeader } from '../../../../ui/components/QuestDetailHeader';
import { Button } from '../../../../ui/components/Button';
import { ListGroup, ListValueRow } from '../../../../ui/components/ListRow';
import { QuestDetailView } from '../../../../ui/components/QuestDetailView';
import { SettingsSection } from '../../../../ui/components/SettingsSection';
import { QuestNotFound } from '../../../../ui/components/QuestNotFound';
import { useTheme } from '../../../../ui/theme/ThemeProvider';
import { space, type } from '../../../../ui/theme/tokens';

export default function HabitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const router = useRouter();
  const today = useToday();
  const { colors: theme } = useTheme();
  const [busy, run] = useSingleFlight();
  const { data, loading } = useQuery(['quests'], async (conn) => {
    const habit = id ? await getHabit(conn, id) : null;
    const occurrences = id ? await listOccurrencesForHabit(conn, id) : [];
    const sessions = id ? await listHabitFocusSessions(conn, id, 10) : [];
    return { habit, occurrences, sessions };
  });

  const habit = data?.habit ?? null;
  const todayOccurrence = data?.occurrences.find((row) => row.localDate === today) ?? null;

  if (!habit) return <QuestNotFound loading={loading} />;

  const method = habit.tracking.method;
  const occurrenceDone = todayOccurrence?.status === 'done';
  const rawProgress = todayOccurrence?.progress ?? 0;
  const units = trackingUnits(habit.tracking, occurrenceDone ? habit.tracking.target : rawProgress, Boolean(occurrenceDone));
  const checkStored = occurrenceDone ? habit.tracking.target : rawProgress;
  const checks = method === 'checklist' ? checklistFlags(habit.tracking, checkStored, false) : undefined;
  const saveProgress = (progress: number) => run(() => setHabitDayProgress(db, systemClock, habit.id, today, progress));
  // Shortcut to a focus session in the habit's category: a duration habit starts with its remaining
  // minutes. The session is not tied to the habit, which is ticked by hand.
  const focusMinutes =
    method === 'duration'
      ? Math.min(PRODUCT.timer.maxFocusMin, Math.max(PRODUCT.timer.minFocusMin, habit.tracking.target - rawProgress))
      : null;
  const startFocus = () => {
    if (!todayOccurrence) return;
    const params: Record<string, string> = {};
    if (habit.categoryId) params.categoryId = habit.categoryId;
    if (focusMinutes !== null) params.minutes = String(focusMinutes);
    router.push({ pathname: '/focus', params } as Href);
  };
  const sessions = data?.sessions ?? [];

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <QuestDetailHeader
        title={habit.title}
        subtitle={en.quests.detail.daily}
        editing={false}
        onCancel={() => undefined}
        actions={
          <QuestDetailActions
            onEdit={() => router.push({ pathname: '/quest/habit/[id]/info', params: { id: habit.id, edit: '1' } } as Href)}
            onInfo={() => router.push({ pathname: '/quest/habit/[id]/info', params: { id: habit.id } } as Href)}
            onData={() => router.push({ pathname: '/quest/habit/[id]/data', params: { id: habit.id } } as Href)}
          />
        }
      />
      <QuestDetailView
        section="progress"
        title={habit.title}
        color={habit.color}
        icon={habit.icon}
        quit={habit.polarity === 'quit'}
        method={method}
        progress={units.done}
        target={units.total}
        unit={habit.tracking.unit}
        checks={checks}
        itemLabels={habit.tracking.items}
        canAdjust={todayOccurrence !== null}
        notice={todayOccurrence === null ? en.quests.detail.notToday : null}
        busy={busy}
        onAdjust={(next) => void saveProgress(next)}
        onToggleCheck={(index) => {
          const flags = checklistFlags(habit.tracking, checkStored, false).slice();
          const current = flags[index];
          if (current === undefined) return;
          flags[index] = !current;
          void saveProgress(encodeChecklistProgress(flags));
        }}
        onReachLevel={method === 'levels' ? (level) => void saveProgress(level) : undefined}
        onMarkDone={() => void saveProgress(habit.tracking.target)}
        onReopen={() => void saveProgress(0)}
        rows={[]}
      />
      {todayOccurrence && !occurrenceDone ? (
        <Button label={en.blocker.habitStart} icon="timer-outline" onPress={startFocus} />
      ) : null}
      <SettingsSection title={en.blocker.habitSessionsTitle}>
        {sessions.length === 0 ? (
          <Text style={[styles.body, { color: theme.textMuted }]}>{en.blocker.habitSessionsEmpty}</Text>
        ) : (
          <ListGroup>
            {sessions.map((session, index) => (
              <ListValueRow
                key={session.id}
                label={en.blocker.habitSessionRow(formatDayShort(toLocalDate(session.startedAt)), formatTimeOfDay(session.startedAt))}
                value={en.blocker.habitSessionValue(
                  formatDuration(session.focusedSec),
                  session.blocked,
                  session.status === 'stopped',
                )}
                separated={index > 0}
              />
            ))}
          </ListGroup>
        )}
      </SettingsSection>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: space.lg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  body: { ...type.body },
});
