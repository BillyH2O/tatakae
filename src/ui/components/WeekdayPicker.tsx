import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { IsoWeekday } from '../../domain/types';
import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, radius, space, touch, type } from '../theme/tokens';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const satisfies readonly IsoWeekday[];

/** Seven toggles Monday → Sunday: the days a habit is planned. */
export function WeekdayPicker({ value, onChange }: { value: readonly IsoWeekday[]; onChange: (days: IsoWeekday[]) => void }) {
  const { colors: theme } = useTheme();
  const toggle = (day: IsoWeekday) => {
    const adding = !value.includes(day);
    if (adding) playUiEffect('filterSmall');
    onChange(adding ? [...value, day].sort() : value.filter((d) => d !== day));
  };

  return (
    <View style={styles.row} accessibilityLabel={en.quests.habitDays}>
      {WEEKDAYS.map((day) => {
        const selected = value.includes(day);
        const label = en.weekdays.short[day - 1] ?? '';
        return (
          <Pressable
            key={day}
            onPress={() => toggle(day)}
            style={[
              styles.day,
              {
                borderColor: theme.cellBorder,
                backgroundColor: theme.cell,
              },
              selected && {
                backgroundColor: withAlpha(theme.action, 0.28),
                borderColor: theme.borderStrong,
                boxShadow: `0 0 12px ${withAlpha(theme.borderStrong, 0.45)}`,
              },
            ]}
            accessibilityRole="checkbox"
            aria-checked={selected}
            accessibilityLabel={label}
          >
            <Text
              style={[styles.label, { color: selected ? theme.text : theme.textMuted }, selected && styles.labelOn]}
              maxFontSizeMultiplier={1.2}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs },
  day: {
    flex: 1,
    minHeight: touch.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: border.thin,
  },
  label: { ...type.caption },
  labelOn: { fontWeight: '600' },
});
