import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import type { DailyGoalDraft, DailyGoalMode } from '../../domain/onboardingGoals';
import type { IsoWeekday } from '../../domain/types';
import { en, formatDuration } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, rpgFont, space, type } from '../theme/tokens';
import type { IconName } from './Button';
import { NumberStepper } from './NumberStepper';
import { SegmentedControl } from './SegmentedControl';

const MODES = [
  { value: 'goal' as const, label: en.onboarding.goalModes.goal, icon: 'target' as const },
  { value: 'none' as const, label: en.onboarding.goalModes.none, icon: 'minus-circle-outline' as const },
  { value: 'rest' as const, label: en.onboarding.goalModes.rest, icon: 'weather-night' as const },
];

const MODE_ICON: Record<DailyGoalMode, IconName> = {
  goal: 'target',
  none: 'minus-circle-outline',
  rest: 'weather-night',
};

const GOALS = PRODUCT.goals;

interface Props {
  weekday: IsoWeekday;
  value: DailyGoalDraft;
  onChange: (draft: DailyGoalDraft) => void;
  /** The mode picker and the stepper are shown under the row. */
  expanded: boolean;
  onToggle: () => void;
  separated?: boolean;
  /** Today's row is marked: changes apply from today. */
  isToday?: boolean;
}

/** One weekday of the goal plan: a settings row (day, current goal) that unfolds into its editor. */
export function DailyGoalEditor({ weekday, value, onChange, expanded, onToggle, separated, isToday }: Props) {
  const { colors: theme } = useTheme();
  const mode: DailyGoalMode = value.kind;
  const minutes = value.kind === 'goal' ? value.minutes : GOALS.dailyStepDefaultMin;
  const day = en.weekdays.long[weekday - 1] ?? '';
  const summary =
    value.kind === 'goal' ? formatDuration(value.minutes * 60) : en.onboarding.goalModes[value.kind];
  const active = value.kind === 'goal';

  return (
    <View
      style={[
        separated && styles.separated,
        separated && { borderTopColor: theme.cellBorder },
        expanded && { backgroundColor: withAlpha(theme.action, 0.08) },
      ]}
    >
      <Pressable
        onPress={() => {
          playUiEffect('filterSmall');
          onToggle();
        }}
        style={({ pressed }) => [
          styles.row,
          pressed && { backgroundColor: withAlpha(theme.action, 0.06) },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${day}, ${summary}`}
        aria-expanded={expanded}
      >
        <MaterialCommunityIcons
          name={MODE_ICON[mode]}
          size={22}
          color={active ? theme.secondary : theme.textFaint}
        />
        <View style={styles.labelLine}>
          <Text style={[styles.label, { color: theme.text }]} numberOfLines={1}>
            {day}
          </Text>
          {isToday ? (
            <Text style={[styles.today, { color: theme.secondary, borderColor: withAlpha(theme.secondary, 0.5) }]}>
              {en.settings.today}
            </Text>
          ) : null}
        </View>
        <Text
          style={[active ? styles.figure : styles.value, { color: active ? theme.figure : theme.textMuted }]}
          numberOfLines={1}
        >
          {summary}
        </Text>
        <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={theme.textMuted} />
      </Pressable>
      {expanded ? (
        <View style={styles.editor}>
          <SegmentedControl
            compact
            quiet
            options={MODES}
            value={mode}
            accessibilityLabel={day}
            onChange={(next) => {
              if (next === 'goal') onChange({ kind: 'goal', minutes });
              else if (next === 'rest') onChange({ kind: 'rest' });
              else onChange({ kind: 'none' });
            }}
          />
          {mode === 'goal' ? (
            <NumberStepper
              value={minutes}
              onChange={(next) => onChange({ kind: 'goal', minutes: next })}
              min={GOALS.dailyStepMin}
              max={GOALS.dailyMaxMin}
              step={GOALS.dailyStepMin}
              label={`${day} ${en.inputs.minutes}`}
              format={(min) => formatDuration(min * 60)}
              compact
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  separated: { borderTopWidth: border.thin },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.md },
  labelLine: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { ...type.body, flexShrink: 1 },
  today: {
    ...type.caption,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: border.thin,
    borderRadius: 8,
    overflow: 'hidden',
  },
  value: { ...type.label, fontWeight: '400' },
  figure: { fontFamily: rpgFont.button, fontSize: 16, fontVariant: ['tabular-nums'] },
  editor: { paddingHorizontal: space.md, paddingBottom: space.md, paddingTop: space.xs, gap: space.sm },
});
