import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TrackingMethod } from '../../domain/tracking';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { questPhase, radius, space, type } from '../theme/tokens';
import { Button } from './Button';
import type { IconName } from './HabitBadge';
import { ListGroup, ListValueRow } from './ListRow';
import { QuestIcon, QuestProgress } from './QuestJournalParts';
import { SettingsSection } from './SettingsSection';
import { AppTextInput } from './AppTextInput';

export function trackingObjectiveLabel(method: TrackingMethod, target: number, unit: string): string {
  const copy = en.quests.detail.objectiveValue;
  if (method === 'yes_no') return copy.yes_no;
  if (method === 'custom' || (method === 'counter' && unit)) return copy.custom(target, unit);
  return copy[method](target);
}

export interface QuestDetailRow {
  icon: IconName;
  label: string;
  value: string;
  /** Shown in place of the value while editing. */
  editor?: ReactNode;
}

interface Props {
  title: string;
  color: string;
  icon: string;
  /** Habit to quit (addiction): "forbidden" badge on the icon. */
  quit?: boolean;
  method: TrackingMethod;
  progress: number;
  target: number;
  canAdjust: boolean;
  /** Shown under the stepper when progress cannot be changed for a reason other than edit mode. */
  notice?: string | null;
  editing?: boolean;
  onTitleChange?: (title: string) => void;
  /** Color and icon pickers, shown under the title while editing. */
  styleEditor?: ReactNode;
  rows: QuestDetailRow[];
  busy?: boolean;
  onAdjust: (next: number) => void;
  onMarkDone: () => void;
  onReopen: () => void;
  /** Unit (custom, or counter when set), shown next to the counter. */
  unit?: string;
  /** Checklist ticks. When set, the stepper is a task list. */
  checks?: readonly boolean[];
  itemLabels?: readonly string[];
  onToggleCheck?: (index: number) => void;
  /** Levels: tap a step to reach it. */
  onReachLevel?: (level: number) => void;
  /** `progress` is the quest page. `details` is the info page. */
  section?: 'progress' | 'details';
}

/** Quest page: icon, facts, and a progress control. Edit turns the same fields into inputs. */
export function QuestDetailView({
  title,
  color,
  icon,
  quit = false,
  method,
  progress,
  target,
  canAdjust,
  notice,
  editing = false,
  onTitleChange,
  styleEditor,
  rows,
  busy,
  onAdjust,
  onMarkDone,
  onReopen,
  unit = '',
  checks,
  itemLabels,
  onToggleCheck,
  onReachLevel,
  section = 'progress',
}: Props) {
  const { colors } = useTheme();
  const field = useFormFieldStyles();
  const goal = Math.max(1, target);
  const current = Math.min(goal, Math.max(0, progress));
  const complete = current >= goal;
  const ratio = current / goal;
  const percent = Math.round(ratio * 100);
  const methodCopy = en.quests.tracking.methods[method];
  const showCounter = method === 'counter' || method === 'custom';
  const showPips = showCounter && goal > 1 && goal <= 12;
  const showLevels = method === 'levels';
  const showChecks = method === 'checklist' && checks != null;

  const detailOffset = (editing ? 1 : 0) + (editing && styleEditor ? 1 : 0);

  return (
    <View style={styles.stack}>
      {section === 'details' ? null : (
        <SettingsSection title={en.quests.detail.progress}>
        <ListGroup>
          <View style={styles.progress}>
            <View style={styles.progressHead}>
              <QuestIcon icon={icon} color={color} phase={questPhase(current, goal)} quit={quit} />
              <View style={styles.progressCopy}>
                <Text style={[styles.method, { color: colors.text }]}>{methodCopy.title}</Text>
              </View>
              <View style={styles.figureBlock}>
                {method === 'yes_no' ? (
                  <Text style={[styles.figure, { color }]}>{complete ? en.quests.detail.yesNoDone : en.quests.detail.yesNoOpen}</Text>
                ) : (
                  <Text style={[styles.figure, { color }]}>
                    {method === 'levels' ? `Lv ${current}` : current}
                    <Text style={[styles.figureTotal, { color: withAlpha(color, 0.55) }]}>
                      {method === 'duration' ? `/${goal} min` : (method === 'custom' || method === 'counter') && unit ? `/${goal} ${unit}` : `/${goal}`}
                    </Text>
                  </Text>
                )}
                {method === 'yes_no' ? null : (
                  <Text style={[styles.percent, { color: withAlpha(color, 0.85) }]}>{en.quests.detail.percent(percent)}</Text>
                )}
              </View>
            </View>
            <QuestProgress ratio={ratio} color={color} />
            {showPips ? (
              <View style={styles.pips} accessibilityElementsHidden>
                {Array.from({ length: goal }, (_, index) => {
                  const filled = index < current;
                  return (
                    <View
                      key={index}
                      style={[
                        styles.pip,
                        {
                          backgroundColor: filled ? color : withAlpha(colors.selected, 0.9),
                          borderColor: filled ? color : colors.border,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ) : null}
            {showLevels ? (
              <View style={styles.levels}>
                {Array.from({ length: goal }, (_, index) => {
                  const level = index + 1;
                  const reached = level <= current;
                  return (
                    <Pressable
                      key={level}
                      onPress={() => onReachLevel?.(reached && level === current ? level - 1 : level)}
                      disabled={!canAdjust || busy}
                      accessibilityRole="button"
                      aria-selected={reached}
                      accessibilityLabel={en.quests.detail.reachLevel(level)}
                      style={({ pressed }) => [
                        styles.level,
                        {
                          borderColor: reached ? color : colors.border,
                          backgroundColor: reached ? withAlpha(color, 0.22) : 'transparent',
                        },
                        pressed && styles.pressed,
                        !canAdjust && styles.disabled,
                      ]}
                    >
                      <Text style={[styles.levelLabel, { color: reached ? color : colors.textMuted }]}>
                        {en.quests.detail.levelLabel(level)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {showChecks ? (
              <View style={styles.checks}>
                {checks.map((checked, index) => (
                  <Pressable
                    key={index}
                    onPress={() => onToggleCheck?.(index)}
                    disabled={!canAdjust || busy}
                    accessibilityRole="checkbox"
                    aria-checked={checked} aria-disabled={!canAdjust}
                    accessibilityLabel={en.quests.tracking.checklistItem(index + 1)}
                    style={({ pressed }) => [styles.checkRow, pressed && styles.pressed, !canAdjust && styles.disabled]}
                  >
                    <MaterialCommunityIcons
                      name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                      size={22}
                      color={checked ? color : colors.textMuted}
                    />
                    <Text style={[styles.checkLabel, { color: colors.text }]}>
                      {itemLabels?.[index]?.trim() || en.quests.tracking.checklistItem(index + 1)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {showCounter ? (
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => onAdjust(current - 1)}
                  disabled={!canAdjust || busy || current <= 0}
                  accessibilityRole="button"
                  accessibilityLabel={en.quests.detail.stepDown}
                  style={({ pressed }) => [
                    styles.step,
                    {
                      borderColor: withAlpha(color, 0.45),
                      backgroundColor: withAlpha(color, 0.12),
                    },
                    pressed && styles.pressed,
                    (!canAdjust || current <= 0) && styles.disabled,
                  ]}
                >
                  <MaterialCommunityIcons name="minus" size={18} color={colors.text} />
                </Pressable>
                <Pressable
                  onPress={() => onAdjust(current + 1)}
                  disabled={!canAdjust || busy || complete}
                  accessibilityRole="button"
                  accessibilityLabel={en.quests.detail.stepUp}
                  style={({ pressed }) => [
                    styles.step,
                    { borderColor: color, backgroundColor: withAlpha(color, 0.22) },
                    pressed && styles.pressed,
                    (!canAdjust || complete) && styles.disabled,
                  ]}
                >
                  <MaterialCommunityIcons name="plus" size={18} color={colors.text} />
                </Pressable>
              </View>
            ) : null}
            {method === 'duration' ? (
              <Text style={[styles.methodHint, { color: colors.textMuted }]}>{en.quests.detail.durationHint}</Text>
            ) : null}
            {notice ? <Text style={[styles.methodHint, { color: colors.textMuted }]}>{notice}</Text> : null}
          </View>
        </ListGroup>
        </SettingsSection>
      )}

      {section === 'progress' ? null : (
        <SettingsSection title={en.quests.detail.details}>
        <ListGroup>
          {editing ? (
            <ListValueRow label={en.quests.habitName} icon="format-title">
              <AppTextInput
                value={title}
                onChangeText={onTitleChange}
                style={field.input}
                placeholderTextColor={field.placeholderColor}
                accessibilityLabel={en.quests.habitName}
              />
            </ListValueRow>
          ) : null}
          {editing && styleEditor ? (
            <ListValueRow label={en.quests.habitIcon} icon="palette-outline" separated>
              {styleEditor}
            </ListValueRow>
          ) : null}
          {rows.map((row, index) => (
            <ListValueRow
              key={row.label}
              label={row.label}
              icon={row.icon}
              value={editing && row.editor ? undefined : row.value}
              separated={index + detailOffset > 0}
            >
              {editing && row.editor ? row.editor : undefined}
            </ListValueRow>
          ))}
        </ListGroup>
        </SettingsSection>
      )}

      {section === 'details' || editing || (method === 'duration' && !complete) ? null : (
        <Button
          label={complete ? en.quests.detail.reopen : en.quests.detail.markDone}
          icon={complete ? 'restore' : 'check'}
          disabled={!canAdjust}
          loading={busy}
          onPress={complete ? onReopen : onMarkDone}
        />
      )}
    </View>
  );
}

/** Method copy, opened from the quest info button. */
export function TrackingMethodDescription({ method }: { method: TrackingMethod }) {
  const { colors } = useTheme();
  const copy = en.quests.tracking.methods[method];
  return (
    <SettingsSection title={copy.title}>
      <ListGroup>
        <View style={styles.progress}>
          <Text style={[styles.levelLabel, { color: colors.text }]}>{copy.body}</Text>
          <Text style={[styles.methodHint, { color: colors.textFaint }]}>{copy.example}</Text>
        </View>
      </ListGroup>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.lg },
  progress: { gap: space.sm, padding: space.md },
  progressHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  progressCopy: { flex: 1, minWidth: 0, gap: 2 },
  method: { ...type.h2 },
  methodHint: { ...type.caption },
  figureBlock: { alignItems: 'flex-end' },
  figure: { fontSize: 22, lineHeight: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  figureTotal: { fontSize: 14, fontWeight: '600' },
  percent: { ...type.caption, fontWeight: '700' },
  pips: { flexDirection: 'row', gap: 4 },
  pip: { flex: 1, height: 6, borderRadius: 3, borderWidth: 1 },
  levels: { gap: space.sm },
  level: {
    minHeight: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.md,
    justifyContent: 'center',
  },
  levelLabel: { ...type.body },
  checks: { gap: space.xs },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 },
  checkLabel: { ...type.body, flex: 1 },
  stepper: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm },
  step: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.35 },
});
