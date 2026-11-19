import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { listCategories } from '../../../../db/repositories';
import { resolveTaskDueDate, taskDueDraftFromDate, type TaskDueDraft } from '../../../../domain/taskDueDate';
import { resolveTracking, trackingTargetCap } from '../../../../domain/tracking';
import type { LocalDate } from '../../../../domain/types';
import { useDb } from '../../../../hooks/useDb';
import { useQuery } from '../../../../hooks/useQuery';
import { useSingleFlight } from '../../../../hooks/useSingleFlight';
import { useToday } from '../../../../hooks/useToday';
import { en } from '../../../../i18n/en';
import { systemClock } from '../../../../services/clock';
import { archiveTaskQuest, getTask, saveTaskEdits } from '../../../../services/questService';
import { QuestFormFields } from '../../../../ui/components/QuestFormFields';
import { EditSaveDock } from '../../../../ui/components/EditSaveDock';
import {
  QuestDeleteButton,
  QuestDetailEditAction,
  QuestDetailHeader,
  useEditOnArrival,
} from '../../../../ui/components/QuestDetailHeader';
import {
  QuestDetailView,
  TrackingMethodDescription,
  trackingObjectiveLabel,
} from '../../../../ui/components/QuestDetailView';
import { taskDueDraftLabel } from '../../../../ui/components/TaskDueDateField';
import { QuestNotFound } from '../../../../ui/components/QuestNotFound';
import { space } from '../../../../ui/theme/tokens';

interface TaskDraft {
  title: string;
  color: string;
  icon: string;
  image: string | null;
  categoryId: string | null;
  due: TaskDueDraft;
  target: string;
  /** Optional unit label (counter only). */
  unit: string;
  items: string[];
}

type Task = NonNullable<Awaited<ReturnType<typeof getTask>>>;

function taskDraft(task: Task, today: LocalDate): TaskDraft {
  return {
    title: task.title,
    color: task.color,
    icon: task.icon,
    image: task.image ?? null,
    categoryId: task.categoryId,
    due: taskDueDraftFromDate(task.dueDate, today),
    target: String(task.tracking.target),
    unit: task.tracking.unit,
    items: [...task.tracking.items],
  };
}

export default function TaskInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const db = useDb();
  const today = useToday();
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const [busy, run] = useSingleFlight();
  const categories = useQuery(['categories'], listCategories).data;
  const { data: task, loading } = useQuery(['quests'], async (conn) => (id ? getTask(conn, id) : null));
  useEditOnArrival(Boolean(task && task.status !== 'archived'), () => {
    if (task) setDraft(taskDraft(task, today));
  });

  if (!task || task.status === 'archived') return <QuestNotFound loading={loading} />;

  const method = task.tracking.method;
  const categoryId = draft?.categoryId ?? task.categoryId;
  const categoryName =
    categories?.find((category) => category.id === categoryId)?.name ?? en.quests.detail.uncategorized;
  const dueDraft = draft?.due ?? taskDueDraftFromDate(task.dueDate, today);
  const dueLabel = taskDueDraftLabel(dueDraft);
  const targetText = draft?.target ?? String(task.tracking.target);
  const target = Number(targetText);
  const targetOk =
    method === 'yes_no' ||
    method === 'checklist' ||
    (Number.isInteger(target) && target >= 1 && target <= trackingTargetCap(method));
  const namedItems = (draft?.items ?? task.tracking.items).map((item) => item.trim()).filter((item) => item.length > 0);
  const checklistOk = method !== 'checklist' || namedItems.length > 0;
  const canSave = draft !== null && draft.title.trim().length > 0 && targetOk && checklistOk;
  const saveEdits = () =>
    run(async () => {
      if (!draft || !canSave) return;
      const dueDate = resolveTaskDueDate(draft.due, today);
      await saveTaskEdits(db, systemClock, task.id, {
        title: draft.title,
        color: draft.color,
        icon: draft.icon,
        image: draft.image,
        categoryId: draft.categoryId,
        dueDate,
        tracking: resolveTracking({
          method,
          target,
          unit: method === 'counter' ? draft.unit : task.tracking.unit,
          items: method === 'checklist' ? draft.items : undefined,
        }),
      });
      setDraft(null);
    });
  const goToQuests = () => router.dismissTo({ pathname: '/quests', params: { kind: 'tasks' } } as Href);
  const startEdit = () => setDraft(taskDraft(task, today));

  return (
    <KeyboardAvoidingView style={styles.scroll} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <QuestDetailHeader
          title={draft?.title.trim() || task.title}
          subtitle={en.quests.detail.info}
          editing={draft !== null}
          onCancel={() => setDraft(null)}
          actions={<QuestDetailEditAction onPress={startEdit} />}
        />
        {draft ? (
          <QuestFormFields
            kind="task"
            due={draft.due}
            onDue={(due) => setDraft({ ...draft, due })}
            today={today}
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
            unit={method === 'counter' ? draft.unit : task.tracking.unit}
            onUnit={method === 'counter' ? (unit) => setDraft({ ...draft, unit }) : undefined}
            items={draft.items}
            onItems={(items) => setDraft({ ...draft, items })}
            previewTarget={method === 'checklist' ? namedItems.length : targetOk ? target : task.tracking.target}
            categories={categories}
            categoryId={draft.categoryId}
            onCategory={(next) => setDraft({ ...draft, categoryId: next })}
          />
        ) : (
          <>
            <TrackingMethodDescription method={method} />
            <QuestDetailView
              section="details"
              title={task.title}
              editing={false}
              onTitleChange={() => undefined}
              styleEditor={null}
              color={task.color}
              icon={task.icon}
              method={method}
              progress={0}
              target={method === 'checklist' ? task.tracking.items.length : task.tracking.target}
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
                    method === 'checklist' ? task.tracking.items.length : task.tracking.target,
                    task.tracking.unit,
                  ),
                },
                { icon: 'calendar-outline', label: en.quests.detail.due, value: dueLabel },
                { icon: 'shape-outline', label: en.quests.detail.category, value: categoryName },
              ]}
            />
          </>
        )}
        {draft ? (
          <QuestDeleteButton
            questTitle={task.title}
            onConfirm={() => {
              void archiveTaskQuest(db, systemClock, task.id).then(goToQuests);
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
