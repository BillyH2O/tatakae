import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { listCategories } from '../../../../db/repositories';
import { maskFromWeekdays, weekdaysFromMask } from '../../../../domain/habits';
import { normalizeHabitTitle } from '../../../../domain/habitStyle';
import { resolveTracking, trackingTargetCap, type TrackingMethod } from '../../../../domain/tracking';
import type { IsoWeekday } from '../../../../domain/types';
import { useDb } from '../../../../hooks/useDb';
import { useQuery } from '../../../../hooks/useQuery';
import { useSingleFlight } from '../../../../hooks/useSingleFlight';
import { en } from '../../../../i18n/en';
import { newId } from '../../../../services/ids';
import { systemClock } from '../../../../services/clock';
import {
  archiveHabitQuest,
  getHabit,
  updateHabit,
  updateHabitDetails,
  updateHabitReminder,
  updateHabitSchedule,
} from '../../../../services/questService';
import { QuestFormFields } from '../../../../ui/components/QuestFormFields';
import { EditSaveDock } from '../../../../ui/components/EditSaveDock';
import {
  QuestDeleteButton,
  QuestDetailHeader,
  QuestDetailInfoActions,
  useEditOnArrival,
} from '../../../../ui/components/QuestDetailHeader';
import {
  QuestDetailView,
  TrackingMethodDescription,
  trackingObjectiveLabel,
} from '../../../../ui/components/QuestDetailView';
import { isReminderValid, reminderValue } from '../../../../ui/components/ReminderField';
import { QuestNotFound } from '../../../../ui/components/QuestNotFound';
import { space } from '../../../../ui/theme/tokens';

interface HabitDraft {
  title: string;
  color: string;
  icon: string;
  image: string | null;
  categoryId: string | null;
  days: IsoWeekday[];
  reminder: string;
  target: string;
  /** Optional unit label (counter only). */
  unit: string;
  items: string[];
}

type Habit = NonNullable<Awaited<ReturnType<typeof getHabit>>>;

function habitDraft(habit: Habit): HabitDraft {
  return {
    title: habit.title,
    color: habit.color,
    icon: habit.icon,
    image: habit.image ?? null,
    categoryId: habit.categoryId,
    days: weekdaysFromMask(habit.weekdaysMask),
    reminder: habit.reminderTime ?? '',
    target: String(habit.tracking.target),
    unit: habit.tracking.unit,
    items: [...habit.tracking.items],
  };
}

export default function HabitInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const router = useRouter();
  const [draft, setDraft] = useState<HabitDraft | null>(null);
  const [busy, run] = useSingleFlight();
  const categories = useQuery(['categories'], listCategories).data;
  const { data: habit, loading } = useQuery(['quests'], async (conn) => (id ? getHabit(conn, id) : null));
  useEditOnArrival(Boolean(habit), () => {
    if (habit) setDraft(habitDraft(habit));
  });

  if (!habit) return <QuestNotFound loading={loading} />;

  const method: TrackingMethod = habit.tracking.method;
  const categoryId = draft?.categoryId ?? habit.categoryId;
  const categoryName =
    categories?.find((category) => category.id === categoryId)?.name ?? en.quests.detail.uncategorized;
  const days = (draft?.days ?? weekdaysFromMask(habit.weekdaysMask))
    .map((day) => en.weekdays.short[day - 1])
    .join(' · ');
  const targetText = draft?.target ?? String(habit.tracking.target);
  const target = Number(targetText);
  const targetOk =
    method === 'yes_no' ||
    method === 'checklist' ||
    (Number.isInteger(target) && target >= 1 && target <= trackingTargetCap(method));
  const namedItems = (draft?.items ?? habit.tracking.items)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  const canSave =
    draft !== null &&
    normalizeHabitTitle(draft.title) !== null &&
    draft.days.length > 0 &&
    isReminderValid(draft.reminder) &&
    targetOk &&
    (method !== 'checklist' || namedItems.length > 0);
  const saveEdits = () =>
    run(async () => {
      if (!draft || !canSave) return;
      const mask = maskFromWeekdays(draft.days);
      const reminder = reminderValue(draft.reminder);
      if (mask !== habit.weekdaysMask)
        await updateHabitSchedule(db, systemClock, habit.id, { weekdaysMask: mask }, newId);
      if (reminder !== habit.reminderTime) await updateHabitReminder(db, systemClock, habit.id, reminder);
      await updateHabit(
        db,
        habit.id,
        {
          categoryId: draft.categoryId,
          tracking: resolveTracking({
            method,
            target,
            unit: method === 'counter' ? draft.unit : habit.tracking.unit,
            items: method === 'checklist' ? draft.items : undefined,
          }),
        },
        systemClock.now(),
      );
      await updateHabitDetails(db, systemClock, habit.id, {
        title: draft.title,
        color: draft.color,
        icon: draft.icon,
        image: draft.image,
      });
      setDraft(null);
    });
  const goToQuests = () => router.dismissTo({ pathname: '/quests', params: { kind: 'habits' } } as Href);
  const startEdit = () => setDraft(habitDraft(habit));

  return (
    <KeyboardAvoidingView style={styles.scroll} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <QuestDetailHeader
          title={draft?.title.trim() || habit.title}
          subtitle={en.quests.detail.info}
          editing={draft !== null}
          onCancel={() => setDraft(null)}
          actions={
            <QuestDetailInfoActions
              onEdit={startEdit}
              onData={() => router.push({ pathname: '/quest/habit/[id]/data', params: { id: habit.id } } as Href)}
            />
          }
        />
        {draft ? (
          <QuestFormFields
            kind="habit"
            days={draft.days}
            onDays={(next) => setDraft({ ...draft, days: next })}
            reminder={draft.reminder}
            onReminder={(reminder) => setDraft({ ...draft, reminder })}
            polarity={habit.polarity}
            title={draft.title}
            onTitle={(title) => setDraft({ ...draft, title })}
            color={draft.color}
            onColor={(color) => setDraft({ ...draft, color })}
            icon={draft.icon}
            onIcon={(icon) => setDraft({ ...draft, icon })}
            image={draft.image}
            onImage={(image) => setDraft({ ...draft, image })}
            method={method}
            targetText={targetText}
            onTargetText={(value) => setDraft({ ...draft, target: value })}
            unit={method === 'counter' ? draft.unit : habit.tracking.unit}
            onUnit={method === 'counter' ? (unit) => setDraft({ ...draft, unit }) : undefined}
            items={draft.items}
            onItems={(items) => setDraft({ ...draft, items })}
            previewTarget={method === 'checklist' ? namedItems.length : targetOk ? target : habit.tracking.target}
            categories={categories}
            categoryId={draft.categoryId}
            onCategory={(next) => setDraft({ ...draft, categoryId: next })}
          />
        ) : (
          <>
            <TrackingMethodDescription method={method} />
            <QuestDetailView
              section="details"
              title={habit.title}
              editing={false}
              onTitleChange={() => undefined}
              styleEditor={null}
              color={habit.color}
              icon={habit.icon}
              quit={habit.polarity === 'quit'}
              method={method}
              progress={0}
              target={method === 'checklist' ? habit.tracking.items.length : habit.tracking.target}
              canAdjust={false}
              onAdjust={() => undefined}
              onMarkDone={() => undefined}
              onReopen={() => undefined}
              rows={[
                {
                  icon: 'flag-outline',
                  label: en.quests.detail.objective,
                  value: trackingObjectiveLabel(
                    method,
                    method === 'checklist' ? habit.tracking.items.length : habit.tracking.target,
                    habit.tracking.unit,
                  ),
                },
                { icon: 'calendar-outline', label: en.quests.detail.plannedDays, value: days },
                {
                  icon: 'bell-outline',
                  label: en.quests.detail.reminder,
                  value: habit.reminderTime ?? en.quests.detail.noReminder,
                },
                { icon: 'shape-outline', label: en.quests.detail.category, value: categoryName },
              ]}
            />
          </>
        )}
        {draft ? (
          <QuestDeleteButton
            questTitle={habit.title}
            onConfirm={() => {
              void archiveHabitQuest(db, systemClock, habit.id).then(goToQuests);
            }}
          />
        ) : null}
      </ScrollView>
      {draft ? <EditSaveDock onSave={() => void saveEdits()} disabled={!canSave || busy} loading={busy} /> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
});
