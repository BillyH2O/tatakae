import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';

import { PRODUCT } from '../../config/product';
import { listCategories } from '../../db/repositories';
import { maskFromWeekdays } from '../../domain/habits';
import { normalizeHabitTitle } from '../../domain/habitStyle';
import { resolveTaskDueDate, type TaskDueDraft } from '../../domain/taskDueDate';
import {
  defaultTrackingTarget,
  resolveTracking,
  trackingTargetCap,
  type Tracking,
  type TrackingMethod,
} from '../../domain/tracking';
import { isoWeekday, toLocalDate } from '../../domain/time/localDate';
import type { HabitPolarity, IsoWeekday, LocalDate, TaskPriority } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { useToday } from '../../hooks/useToday';
import { en } from '../../i18n/en';
import { createHabitQuest, createTaskQuest } from '../../services/questService';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { FeatureScreenHeader, HeaderChip } from '../../ui/components/FeatureScreenHeader';
import { EditSaveDock } from '../../ui/components/EditSaveDock';
import { QuestFormFields } from '../../ui/components/QuestFormFields';
import { isReminderValid, reminderValue } from '../../ui/components/ReminderField';
import { SegmentedControl } from '../../ui/components/SegmentedControl';
import { goBackOr } from '../../ui/navigation/goBackOr';
import { useSettingsScreenStyles } from '../../ui/settings/useSettingsScreenStyles';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { space, type } from '../../ui/theme/tokens';

type Kind = 'task' | 'habit';

function defaultHabitDays(today: LocalDate): IsoWeekday[] {
  const weekday = isoWeekday(today);
  const weekdays: IsoWeekday[] = [1, 2, 3, 4, 5];
  return weekdays.includes(weekday) ? weekdays : [...weekdays, weekday].sort((a, b) => a - b);
}

function kindFromParam(value: string | string[] | undefined): Kind {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'habit' ? 'habit' : 'task';
}

function categoryFromParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && raw.length > 0 ? raw : null;
}

function chosenTracking(
  method: TrackingMethod,
  targetText: string,
  unit: string,
  items: readonly string[],
): Tracking | null {
  if (method === 'yes_no') return resolveTracking({ method });
  if (method === 'checklist') {
    const named = items.map((item) => item.trim()).filter((item) => item.length > 0);
    if (named.length === 0) return null;
    return resolveTracking({ method, items: named });
  }
  const target = Number(targetText);
  if (!Number.isInteger(target) || target < 1 || target > trackingTargetCap(method)) return null;
  if (method === 'custom' && unit.trim().length === 0) return null;
  return resolveTracking({ method, target, unit });
}

const fieldBlock = StyleSheet.create({
  flex: { flex: 1 },
  hint: { ...type.caption, marginTop: -space.sm },
});

export default function NewQuestScreen() {
  const db = useDb();
  const router = useRouter();
  const today = useToday();
  const screen = useSettingsScreenStyles();
  const { kind: kindParam, categoryId: categoryParam } = useLocalSearchParams<{
    kind?: string;
    categoryId?: string;
  }>();
  const categories = useQuery(['categories'], listCategories).data;
  const [kind, setKind] = useState<Kind>(() => kindFromParam(kindParam));
  const [categoryId, setCategoryId] = useState<string | null>(() => categoryFromParam(categoryParam));
  const [title, setTitle] = useState('');
  const [color, setColor] = useState<string>(PRODUCT.habits.defaultColor);
  const [icon, setIcon] = useState<string>(PRODUCT.habits.defaultIcon);
  const [image, setImage] = useState<string | null>(null);
  const [days, setDays] = useState<IsoWeekday[]>(() => defaultHabitDays(today));
  const [due, setDue] = useState<TaskDueDraft>({ kind: 'today' });
  const [reminder, setReminder] = useState('');
  const { colors } = useTheme();
  const [polarity, setPolarity] = useState<HabitPolarity>('build');
  const [method, setMethod] = useState<TrackingMethod>('yes_no');
  const [targetText, setTargetText] = useState(String(defaultTrackingTarget('yes_no')));
  const [unit, setUnit] = useState('');
  const [items, setItems] = useState<string[]>(['', '', '']);
  // A ref-backed guard: two taps in the same frame must not create the quest twice.
  const [loading, run] = useSingleFlight();
  // A to-do and a habit to quit are a single check; only a habit to build has a tracking method.
  const simpleCheck = kind === 'task' || polarity === 'quit';
  const tracking = simpleCheck ? resolveTracking({ method: 'yes_no' }) : chosenTracking(method, targetText, unit, items);
  const canSave =
    tracking !== null &&
    normalizeHabitTitle(title) !== null &&
    (kind === 'task' || (days.length > 0 && isReminderValid(reminder)));

  const chooseMethod = (next: TrackingMethod) => {
    setMethod(next);
    setTargetText(String(defaultTrackingTarget(next)));
    if (next !== 'custom' && next !== 'counter') setUnit('');
    if (next === 'checklist') setItems(['', '', '']);
  };

  const save = () =>
    run(async () => {
      if (!canSave || !tracking) return;
      try {
        const id = newId();
        if (kind === 'task') {
          const todayDate = toLocalDate(systemClock.now());
          const dueDate = resolveTaskDueDate(due, todayDate);
          await createTaskQuest(db, systemClock, {
            id,
            title: title.trim(),
            color: PRODUCT.habits.defaultColor,
            icon: PRODUCT.quests.todoIcon,
            image: null,
            categoryId,
            dueDate,
            priority: 1 as TaskPriority,
            tracking,
          });
        } else {
          await createHabitQuest(
            db,
            systemClock,
            {
              id,
              title,
              color,
              icon,
              image,
              categoryId,
              weekdaysMask: maskFromWeekdays(days),
              reminderTime: reminderValue(reminder),
              tracking,
              polarity,
            },
            newId,
          );
        }
        // Back to the list already in the stack (not a second copy of it), showing the new quest's kind.
        router.dismissTo({ pathname: '/quests', params: { kind: kind === 'task' ? 'tasks' : 'habits' } } as Href);
      } catch {
        Alert.alert(en.quests.newTask, en.quests.saveFailed);
      }
    });

  return (
    <KeyboardAvoidingView style={fieldBlock.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={fieldBlock.flex}
        contentContainerStyle={screen.featurePage}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      >
        <FeatureScreenHeader
          showBack
          title={en.quests.newQuest}
          trailing={
            <HeaderChip
              icon="close"
              label={en.common.cancel}
              accessibilityLabel={en.common.cancel}
              effect="cancel"
              onPress={() => goBackOr(router, '/quests' as Href)}
            />
          }
        />
        <SegmentedControl
          options={[
            { value: 'task', label: en.quests.kindTodo, icon: PRODUCT.quests.todoIcon },
            { value: 'habit', label: en.quests.kindHabit, icon: 'repeat' },
          ]}
          value={kind}
          onChange={setKind}
        />
        {kind === 'task' ? (
          <Text style={[fieldBlock.hint, { color: colors.textMuted }]}>{en.quests.todoHint}</Text>
        ) : null}
        <QuestFormFields
          {...(kind === 'task'
            ? { kind, due, onDue: setDue, today }
            : {
                kind,
                days,
                onDays: setDays,
                reminder,
                onReminder: setReminder,
                polarity,
                onPolarity: setPolarity,
              })}
          title={title}
          onTitle={setTitle}
          color={kind === 'task' ? PRODUCT.habits.defaultColor : color}
          onColor={setColor}
          icon={kind === 'task' ? PRODUCT.quests.todoIcon : icon}
          onIcon={setIcon}
          image={image}
          onImage={setImage}
          method={simpleCheck ? 'yes_no' : method}
          onMethod={chooseMethod}
          targetText={targetText}
          onTargetText={setTargetText}
          unit={unit}
          onUnit={setUnit}
          items={items}
          onItems={setItems}
          previewTarget={tracking?.target ?? 1}
          categories={categories}
          categoryId={categoryId}
          onCategory={setCategoryId}
        />
      </ScrollView>
      <EditSaveDock
        label={en.common.create}
        disabled={!canSave || loading}
        loading={loading}
        onSave={() => void save()}
      />
    </KeyboardAvoidingView>
  );
}
