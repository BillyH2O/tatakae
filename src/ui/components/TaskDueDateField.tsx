import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  selectedDueDate,
  taskDueDraftFromPickedDate,
  type TaskDueDraft,
} from '../../domain/taskDueDate';
import { addMonths, firstDayOfMonth } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { en, formatDayLong, formatMonthYear } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { useTheme } from '../theme/ThemeProvider';
import { border, space, type } from '../theme/tokens';
import { Chip } from './Chip';
import { MonthCalendar } from './MonthCalendar';

interface Props {
  value: TaskDueDraft;
  onChange: (value: TaskDueDraft) => void;
  today: LocalDate;
}

export function taskDueDraftLabel(draft: TaskDueDraft): string {
  switch (draft.kind) {
    case 'none':
      return en.quests.detail.noDue;
    case 'today':
      return en.quests.dueToday;
    case 'tomorrow':
      return en.quests.dueTomorrow;
    case 'date':
      return formatDayLong(draft.date);
  }
}

/** Quick due presets plus a month grid for any calendar day. */
export function TaskDueDateField({ value, onChange, today }: Props) {
  const { colors: theme } = useTheme();
  const picked = selectedDueDate(value, today);
  const [month, setMonth] = useState(() => firstDayOfMonth(picked ?? today));

  const showCalendar = value.kind !== 'none';
  const calendarSelected = picked ?? today;

  const pickPreset = (draft: TaskDueDraft) => {
    onChange(draft);
    const date = selectedDueDate(draft, today);
    if (date) setMonth(firstDayOfMonth(date));
  };

  const pickDay = (date: LocalDate) => {
    onChange(taskDueDraftFromPickedDate(date, today));
    setMonth(firstDayOfMonth(date));
  };

  const shiftMonth = (delta: -1 | 1) => {
    playUiEffect('filterSmall');
    setMonth((current) => addMonths(current, delta));
  };

  return (
    <View style={styles.root}>
      <View style={styles.chips}>
        <Chip
          label={en.quests.noDueDate}
          selected={value.kind === 'none'}
          onPress={() => pickPreset({ kind: 'none' })}
        />
        <Chip label={en.quests.dueToday} selected={value.kind === 'today'} onPress={() => pickPreset({ kind: 'today' })} />
        <Chip
          label={en.quests.dueTomorrow}
          selected={value.kind === 'tomorrow'}
          onPress={() => pickPreset({ kind: 'tomorrow' })}
        />
      </View>
      {showCalendar ? (
        <View style={styles.calendarBlock}>
          <View style={styles.pager}>
            <Pressable
              onPress={() => shiftMonth(-1)}
              style={({ pressed }) => [styles.arrow, { borderColor: theme.border }, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={en.quests.duePreviousMonth}
            >
              <MaterialCommunityIcons name="chevron-left" size={22} color={theme.text} />
            </Pressable>
            <Text style={[styles.monthLabel, { color: theme.text }]} accessibilityRole="header">
              {formatMonthYear(month)}
            </Text>
            <Pressable
              onPress={() => shiftMonth(1)}
              style={({ pressed }) => [styles.arrow, { borderColor: theme.border }, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={en.quests.dueNextMonth}
            >
              <MaterialCommunityIcons name="chevron-right" size={22} color={theme.text} />
            </Pressable>
          </View>
          <MonthCalendar month={month} today={today} selected={calendarSelected} cells={undefined} onSelect={pickDay} />
          {value.kind === 'date' ? (
            <Text style={[styles.pickedLabel, { color: theme.textMuted }]}>{formatDayLong(value.date)}</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  calendarBlock: { gap: space.sm },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: border.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  monthLabel: { ...type.label, flex: 1, textAlign: 'center' },
  pickedLabel: { ...type.caption, textAlign: 'center' },
});
