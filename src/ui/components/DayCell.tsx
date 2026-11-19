import { Pressable, StyleSheet, Text, View } from 'react-native';

import { scoreBucket, scoreDisplay, type DayCellState } from '../../domain/scores';
import { en, formatDayLong } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { colors, type } from '../theme/tokens';

interface Props {
  date: string;
  /** One-letter weekday ("M"). Omitted in the month grid, which has column headers. */
  weekday?: string;
  state: DayCellState;
  selected: boolean;
  isToday: boolean;
  onPress: () => void;
  /** Smaller ring so seven columns fit a month. */
  dense?: boolean;
}

const CIRCLE = 40;

/** What the cell says in words (the color is never the only signal). */
export function dayCellStateText(state: DayCellState): string {
  const cell = en.home.calendar;
  switch (state.kind) {
    case 'today':
      return cell.stateInProgress(scoreDisplay(state.score));
    case 'past':
      return cell.stateScore(scoreDisplay(state.score));
    case 'future':
      return cell.stateFuture;
    case 'rest':
      return cell.stateRest;
    case 'noGoal':
      return cell.stateNoGoal;
  }
}

function mainText(state: DayCellState): string {
  switch (state.kind) {
    case 'today':
    case 'past':
      return String(scoreDisplay(state.score));
    case 'rest':
      return en.home.calendar.rest;
    case 'noGoal':
    case 'future':
      return en.home.calendar.noGoal;
  }
}

function ringColor(state: DayCellState, highlighted: boolean, cyan: string): string {
  if (state.kind === 'today' || state.kind === 'past') {
    return highlighted ? cyan : colors.score[scoreBucket(state.score)];
  }
  return colors.score.neutral;
}

function mainColor(state: DayCellState, highlighted: boolean): string {
  if (state.kind === 'today' || state.kind === 'past') {
    return highlighted ? colors.text : colors.score[scoreBucket(state.score)];
  }
  return colors.textMuted;
}

export function DayCell({ date, weekday, state, selected, isToday, onPress, dense }: Props) {
  const { colors: theme } = useTheme();
  const label = `${formatDayLong(date)}, ${dayCellStateText(state)}${selected ? `, ${en.home.calendar.selected}` : ''}`;
  const ring = ringColor(state, selected, theme.figure);
  const compactMain = state.kind === 'rest' || state.kind === 'noGoal' || state.kind === 'future';
  const circle = dense ? 32 : CIRCLE;

  return (
    <Pressable
      onPress={onPress}
      style={styles.cell}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={selected}
    >
      {weekday ? (
        <Text
          style={[styles.weekday, (selected || isToday) && styles.weekdayActive]}
          maxFontSizeMultiplier={1.3}
        >
          {weekday}
        </Text>
      ) : null}
      <View
        style={[
          styles.ring,
          { borderColor: ring, width: circle, height: circle, borderRadius: circle / 2 },
          selected && [
            styles.ringSelected,
            {
              backgroundColor: withAlpha(theme.action, 0.18),
              boxShadow: `0 0 12px ${withAlpha(theme.borderStrong, 0.45)}`,
            },
          ],
          isToday && !selected && styles.ringToday,
        ]}
      >
        <Text
          style={[
            compactMain ? styles.mainCompact : styles.main,
            { color: mainColor(state, selected) },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.3}
        >
          {mainText(state)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  weekday: { ...type.caption, color: colors.textMuted, fontWeight: '600' },
  weekdayActive: { color: colors.text, fontWeight: '700' },
  ring: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  ringSelected: {
    borderWidth: 3,
    backgroundColor: withAlpha(colors.action, 0.18),
  },
  ringToday: {
    borderWidth: 2,
  },
  main: { ...type.caption, fontWeight: '700', fontVariant: ['tabular-nums'] },
  mainCompact: { ...type.caption, fontWeight: '600', fontSize: 9, lineHeight: 11 },
});
