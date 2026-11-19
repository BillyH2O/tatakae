import { StyleSheet, View } from 'react-native';

import type { LocalDate } from '../../domain/types';
import { addDays } from '../../domain/time/localDate';
import type { DayCellData } from '../../hooks/useHome';
import { en } from '../../i18n/en';
import { space } from '../theme/tokens';
import { DayCell } from './DayCell';

interface Props {
  weekFrom: LocalDate;
  today: LocalDate;
  selected: LocalDate;
  /** Undefined while the week is loading. */
  cells: DayCellData[] | undefined;
  onSelect: (date: LocalDate) => void;
}

/** Monday → Sunday strip for the current week: one compact cell per day with its score or state. */
export function WeekCalendar({ weekFrom, today, selected, cells, onSelect }: Props) {
  return (
    <View style={styles.root} accessibilityLabel={en.home.calendar.stripA11y}>
      <View style={styles.row}>
        {(cells ?? placeholderCells(weekFrom)).map((cell, index) => (
          <DayCell
            key={cell.date}
            date={cell.date}
            weekday={(en.weekdays.short[index] ?? '').slice(0, 1)}
            state={cell.state}
            selected={cell.date === selected}
            isToday={cell.date === today}
            onPress={() => onSelect(cell.date)}
          />
        ))}
      </View>
    </View>
  );
}

function placeholderCells(weekFrom: LocalDate): DayCellData[] {
  return Array.from({ length: 7 }, (_, index) => ({ date: addDays(weekFrom, index), state: { kind: 'future' as const } }));
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  row: { flexDirection: 'row', gap: 5 },
});
