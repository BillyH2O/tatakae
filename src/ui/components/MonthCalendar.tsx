import { StyleSheet, Text, View } from 'react-native';

import { addDays, firstDayOfMonth, isoWeekday, lastDayOfMonth, weekStart } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import type { DayCellData } from '../../hooks/useHome';
import { en } from '../../i18n/en';
import { colors, type } from '../theme/tokens';
import { DayCell } from './DayCell';

interface Props {
  month: LocalDate;
  today: LocalDate;
  selected: LocalDate;
  cells: DayCellData[] | undefined;
  onSelect: (date: LocalDate) => void;
}

/** Monday-first month: column letters, one score circle per day, days outside the month left blank. */
export function MonthCalendar({ month, today, selected, cells, onSelect }: Props) {
  const from = firstDayOfMonth(month);
  const to = lastDayOfMonth(month);
  const byDate = new Map(cells?.map((cell) => [cell.date, cell]));

  const weeks: (LocalDate | null)[][] = [];
  for (let cursor = weekStart(from); cursor <= to; cursor = addDays(cursor, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, index) => {
        const date = addDays(cursor, index);
        return date >= from && date <= to ? date : null;
      }),
    );
  }

  return (
    <View accessibilityLabel={en.stats.monthA11y}>
      <View style={styles.row}>
        {en.weekdays.short.map((label, index) => (
          <Text key={index} style={styles.header}>
            {label.slice(0, 1)}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week.find((day) => day !== null) ?? 'empty'} style={styles.row}>
          {week.map((date, index) =>
            date ? (
              <DayCell
                key={date}
                date={date}
                state={byDate.get(date)?.state ?? { kind: date > today ? 'future' : 'noGoal' }}
                selected={date === selected}
                isToday={date === today}
                onPress={() => onSelect(date)}
                dense
              />
            ) : (
              <View key={`gap-${isoWeekday(week.find((day) => day !== null) ?? from)}-${index}`} style={styles.gap} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  header: { ...type.caption, flex: 1, textAlign: 'center', color: colors.textMuted, fontWeight: '600' },
  gap: { flex: 1, minWidth: 0 },
});
