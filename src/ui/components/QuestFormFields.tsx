import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { PRODUCT } from '../../config/product';
import type { TaskDueDraft } from '../../domain/taskDueDate';
import { defaultTrackingTarget, trackingTargetCap, type TrackingMethod } from '../../domain/tracking';
import type { Category, HabitPolarity, IsoWeekday, LocalDate } from '../../domain/types';
import { en, formatDuration } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { ChecklistItemFields } from './ChecklistItemFields';
import { ColorField, FormPreview, FormSection, NameLookRow } from './FormSection';
import { IconCatalogModal } from './IconCatalogModal';
import { ImageChoiceModal, ImageField } from './ImageChoice';
import { NumberStepper } from './NumberStepper';
import { QuestCard } from './QuestCard';
import { QuestCategoryChoice } from './QuestCategoryChoice';
import { ReminderField } from './ReminderField';
import { SegmentedControl } from './SegmentedControl';
import { TaskDueDateField } from './TaskDueDateField';
import { TrackingMethodPicker } from './TrackingMethodPicker';
import { WeekdayPicker } from './WeekdayPicker';
import { AppTextInput } from './AppTextInput';

function goalTitle(method: TrackingMethod): string {
  if (method === 'duration') return en.quests.tracking.goalMinutes;
  if (method === 'levels') return en.quests.tracking.goalLevels;
  if (method === 'custom') return en.quests.tracking.goalCount;
  return en.quests.tracking.target;
}

/** Fields shared by a habit and a task. */
interface QuestFields {
  title: string;
  onTitle: (title: string) => void;
  color: string;
  onColor: (color: string) => void;
  icon: string;
  onIcon: (icon: string) => void;
  /** Background image (library key or stored photo); null = automatic wallpaper. */
  image: string | null;
  onImage: (image: string | null) => void;
  method: TrackingMethod;
  /** When given (new habit), the method is chosen here with an inline selector. */
  onMethod?: (method: TrackingMethod) => void;
  /** Goal as typed; ignored for yes / no and checklist. */
  targetText: string;
  onTargetText: (value: string) => void;
  /** Custom unit: editable when `onUnit` is given (new quest), shown in the meter otherwise. */
  unit: string;
  onUnit?: (value: string) => void;
  items: readonly string[];
  onItems: (items: string[]) => void;
  /** Goal the preview shows, once the typed one is valid. */
  previewTarget: number;
  categories: readonly Category[] | undefined;
  categoryId: string | null;
  onCategory: (categoryId: string | null) => void;
}

export type QuestFormFieldsProps = QuestFields &
  (
    | { kind: 'task'; due: TaskDueDraft; onDue: (due: TaskDueDraft) => void; today: LocalDate }
    | {
        kind: 'habit';
        days: IsoWeekday[];
        onDays: (days: IsoWeekday[]) => void;
        reminder: string;
        onReminder: (reminder: string) => void;
        polarity: HabitPolarity;
        /** When given (new habit), build / quit is chosen here; otherwise it is fixed. */
        onPolarity?: (polarity: HabitPolarity) => void;
      }
  );

/**
 * Body of the quest form, the same when creating and editing a quest.
 * To-do: name (fixed check icon), due date, category — a simple check.
 * Habit: build / quit, name with icon and color, image, tracking (build only), days, reminder, category.
 */
export function QuestFormFields(props: QuestFormFieldsProps) {
  const field = useFormFieldStyles();
  const { colors } = useTheme();
  const [lookOpen, setLookOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const { method } = props;
  const habit = props.kind === 'habit';
  const quit = props.kind === 'habit' && props.polarity === 'quit';
  const placeholder = habit ? en.quests.habitNamePlaceholder : en.quests.taskTitle;
  // A quit habit is a daily "held on" check: no method, no goal.
  const showGoal = !quit && method !== 'yes_no';

  return (
    <>
      <FormPreview>
        <QuestCard
          title={props.title.trim() || placeholder}
          color={props.color}
          icon={props.icon}
          done={0}
          total={props.previewTarget}
          chrome="glow"
          glowEffect="pulsar"
          iconTone="white"
          meter={quit ? en.quests.polarity.quit : en.quests.tracking.meter(method, 0, props.previewTarget, props.unit)}
          openLabel={props.title}
          toggleLabel={props.title}
          quit={quit}
        />
      </FormPreview>
      {props.kind === 'habit' && props.onPolarity ? (
        <FormSection title={en.quests.polarity.title}>
          <SegmentedControl
            options={[
              { value: 'build', label: en.quests.polarity.build, icon: 'arrow-up-bold-circle-outline' },
              { value: 'quit', label: en.quests.polarity.quit, icon: 'cancel' },
            ]}
            value={props.polarity}
            onChange={props.onPolarity}
            accessibilityLabel={en.quests.polarity.title}
          />
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            {quit ? en.quests.polarity.quitHint : en.quests.polarity.buildHint}
          </Text>
        </FormSection>
      ) : null}
      <FormSection title={en.form.name}>
        <NameLookRow
          name={props.title}
          onName={props.onTitle}
          icon={props.icon}
          color={props.color}
          onEditLook={habit ? () => setLookOpen(true) : undefined}
          placeholder={placeholder}
          maxLength={PRODUCT.habits.maxTitleLength}
          quit={quit}
        />
      </FormSection>
      {habit ? (
        <>
          <FormSection title={en.quests.habitColor}>
            <ColorField value={props.color} palette={PRODUCT.habits.colorPalette} onChange={props.onColor} />
          </FormSection>
          <FormSection title={en.form.image}>
            <ImageField value={props.image} onChoose={() => setImageOpen(true)} onClear={() => props.onImage(null)} />
          </FormSection>
        </>
      ) : null}
      {habit && !quit && props.onMethod ? (
        <FormSection title={en.quests.tracking.title}>
          <TrackingMethodPicker value={method} onChange={props.onMethod} />
        </FormSection>
      ) : null}
      {!showGoal ? null : method === 'checklist' ? (
        <FormSection title={en.quests.tracking.methods.checklist.title}>
          <ChecklistItemFields items={[...props.items]} onChange={props.onItems} />
        </FormSection>
      ) : (
        <FormSection title={goalTitle(method)}>
          <NumberStepper
            value={Math.max(1, Number.parseInt(props.targetText, 10) || defaultTrackingTarget(method))}
            onChange={(next) => props.onTargetText(String(next))}
            min={1}
            max={trackingTargetCap(method)}
            step={method === 'duration' ? PRODUCT.timer.customStepMin : 1}
            label={goalTitle(method)}
            format={method === 'duration' ? (min) => formatDuration(min * 60) : String}
            // Counts can be typed; a duration keeps its h / min steps.
            editable={method !== 'duration'}
          />
          {(method === 'custom' || method === 'counter') && props.onUnit ? (
            <AppTextInput
              value={props.unit}
              onChangeText={props.onUnit}
              style={field.input}
              placeholder={
                method === 'counter' ? en.quests.tracking.unitOptionalPlaceholder : en.quests.tracking.unitPlaceholder
              }
              placeholderTextColor={field.placeholderColor}
              maxLength={PRODUCT.quests.maxTrackingUnitLength}
              accessibilityLabel={method === 'counter' ? en.quests.tracking.unitOptional : en.quests.tracking.unit}
            />
          ) : null}
        </FormSection>
      )}
      {props.kind === 'task' ? (
        <FormSection title={en.quests.dueDate}>
          <TaskDueDateField value={props.due} onChange={props.onDue} today={props.today} />
        </FormSection>
      ) : (
        <>
          <FormSection title={en.quests.habitDays}>
            <WeekdayPicker value={props.days} onChange={props.onDays} />
          </FormSection>
          <FormSection title={en.quests.detail.reminder}>
            <ReminderField hideLabel value={props.reminder} onChange={props.onReminder} />
          </FormSection>
        </>
      )}
      {props.categories ? (
        <FormSection title={en.form.category}>
          <QuestCategoryChoice categories={props.categories} value={props.categoryId} onChange={props.onCategory} />
        </FormSection>
      ) : null}
      <IconCatalogModal
        visible={lookOpen}
        color={props.color}
        icon={props.icon}
        palette={PRODUCT.habits.colorPalette}
        icons={PRODUCT.habits.iconChoices}
        onColorChange={props.onColor}
        onIconChange={props.onIcon}
        onClose={() => setLookOpen(false)}
        part="icon"
      />
      <ImageChoiceModal
        visible={imageOpen}
        value={props.image}
        onPick={(image) => {
          props.onImage(image);
          setImageOpen(false);
        }}
        onClose={() => setImageOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  hint: { ...type.caption, marginTop: space.sm },
});
