import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart as GiftedBarChart, type stackDataItem } from 'react-native-gifted-charts';

import type { HabitDayCount } from '../../domain/habits';
import { isoWeekday } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { en, formatDayLong } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { type } from '../theme/tokens';

const PLOT_HEIGHT = 140;
const Y_LABEL_WIDTH = 24;
const WEEK_LENGTH = 7;
/** Month view: one x label every N days so the axis stays readable on a 360 px screen. */
const MONTH_LABEL_STEP = 5;
const MONTH_LABEL_WIDTH = 24;

interface Props {
  days: readonly HabitDayCount[];
  today: LocalDate;
}

/**
 * Habits done per day: one segment per habit done, in the habit's color, stacked on a pale track
 * that reaches the number of habits planned that day.
 */
export function HabitStackChart({ days, today }: Props) {
  const { colors: theme } = useTheme();
  const [width, setWidth] = useState(0);
  const compact = days.length > WEEK_LENGTH;

  const maxPlanned = Math.max(1, ...days.map((day) => day.planned));
  const slot = width > 0 ? (width - Y_LABEL_WIDTH) / days.length : 0;
  const barWidth = compact ? Math.max(4, slot * 0.6) : Math.min(28, slot * 0.6);
  const spacing = Math.max(0, slot - barWidth);
  const track = withAlpha(theme.textMuted, 0.16);

  const data: stackDataItem[] = days.map((day) => {
    const isToday = day.date === today;
    const dayNumber = Number(day.date.slice(-2));
    const weekday = en.weekdays.short[isoWeekday(day.date) - 1] ?? '';
    const rest = day.planned - day.done.length;
    const stacks = day.done.map((color) => ({ value: 1, color }));
    if (rest > 0) stacks.push({ value: rest, color: day.future ? withAlpha(theme.textMuted, 0.07) : track });
    // gifted-charts needs at least one segment to lay a slot out.
    if (stacks.length === 0) stacks.push({ value: 0, color: 'transparent' });
    return {
      stacks,
      borderTopLeftRadius: 4,
      borderTopRightRadius: 4,
      labelComponent: () =>
        compact ? (
          <View style={[styles.monthLabel, { marginHorizontal: (barWidth - MONTH_LABEL_WIDTH) / 2 }]}>
            <Text style={[styles.axis, { color: theme.textMuted }]} numberOfLines={1}>
              {dayNumber === 1 || dayNumber % MONTH_LABEL_STEP === 0 ? dayNumber : ''}
            </Text>
          </View>
        ) : (
          <Text style={[styles.axis, { color: theme.textMuted }, isToday && { color: theme.figure, fontWeight: '700' }]}>
            {weekday.slice(0, 1)}
          </Text>
        ),
    };
  });

  const a11y = days
    .filter((day) => !day.future && day.planned > 0)
    .map((day) => en.stats.habits.chartDayA11y(formatDayLong(day.date), day.done.length, day.planned))
    .join('. ');

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} accessible accessibilityLabel={a11y}>
      {width > 0 ? (
        <GiftedBarChart
          stackData={data}
          width={width - Y_LABEL_WIDTH}
          height={PLOT_HEIGHT}
          barWidth={barWidth}
          spacing={spacing}
          initialSpacing={spacing / 2}
          endSpacing={0}
          disableScroll
          isAnimated={false}
          noOfSections={maxPlanned}
          maxValue={maxPlanned}
          stepValue={1}
          yAxisLabelTexts={Array.from({ length: maxPlanned + 1 }, (_, index) => String(index))}
          yAxisLabelWidth={Y_LABEL_WIDTH}
          yAxisTextStyle={[styles.yText, { color: theme.textMuted }]}
          yAxisThickness={0}
          xAxisThickness={1}
          xAxisColor={theme.cellBorder}
          rulesColor={withAlpha(theme.actionBright, 0.14)}
          rulesType="solid"
          labelsExtraHeight={compact ? 0 : 6}
        />
      ) : (
        <View style={{ height: PLOT_HEIGHT }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  yText: { ...type.caption, fontSize: 11 },
  axis: { ...type.caption, fontSize: 11, textAlign: 'center' },
  monthLabel: { width: MONTH_LABEL_WIDTH, alignItems: 'center' },
});
