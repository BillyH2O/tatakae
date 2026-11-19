import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isCurrentPeriod, periodRange, relativePeriod, type StatsPeriod, type StatsViewMode } from '../../domain/stats';
import type { LocalDate } from '../../domain/types';
import { en, formatDayShort, formatMonthYear, formatWeekRange } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';
import { PeriodPill } from './PeriodPill';
import { type SegmentedControlIcon } from './SegmentedControl';

const PERIOD_OPTIONS = [
  { value: 'day' as const, label: en.stats.periodTabs.day },
  { value: 'week' as const, label: en.stats.periodTabs.week },
  { value: 'month' as const, label: en.stats.periodTabs.month },
];

const MODE_OPTIONS: readonly { value: StatsViewMode; label: string; icon: SegmentedControlIcon }[] = [
  { value: 'summary', label: en.stats.modes.summary, icon: 'view-dashboard-outline' },
  { value: 'pomodoro', label: en.stats.modes.pomodoro, icon: 'timer-outline' },
  { value: 'screen', label: en.stats.modes.screen, icon: 'cellphone' },
  { value: 'habits', label: en.stats.modes.habits, icon: 'calendar-check-outline' },
];

interface Props {
  mode: StatsViewMode;
  /** Hides the Summary / Pomodoro / Habits switch. The period row stays. */
  showModes?: boolean;
  period: StatsPeriod;
  selected: LocalDate;
  today: LocalDate;
  onMode: (mode: StatsViewMode) => void;
  onPeriod: (period: StatsPeriod) => void;
  onShift: (delta: -1 | 1) => void;
  onGoToToday: () => void;
  /** The page shows `StatsPeriodNav` in its header: only the tabs stay here. */
  periodInHeader?: boolean;
}

/** "This week" / "Last week"…, and the dates only for older periods. */
function periodLabel(period: StatsPeriod, selected: LocalDate, today: LocalDate, compact = false): string {
  const relative = relativePeriod(period, selected, today);
  if (relative === 0) return en.stats.thisPeriod[period];
  if (relative === -1) return en.stats.lastPeriod[period];
  if (period === 'day') return formatDayShort(selected);
  const range = periodRange(period, selected);
  const label = period === 'month' ? formatMonthYear(selected) : formatWeekRange(range.from, range.to);
  // In the header, this year's periods drop the year so the title keeps its room.
  const year = ` ${today.slice(0, 4)}`;
  return compact && label.endsWith(year) && range.from.startsWith(today.slice(0, 4)) ? label.slice(0, -year.length) : label;
}

/** Chart set, period (day / week / month), and previous / next. No calendar grid. */
export function StatsToolbar({
  mode,
  showModes = true,
  period,
  selected,
  today,
  onMode,
  onPeriod,
  onShift,
  onGoToToday,
  periodInHeader = false,
}: Props) {
  const { colors: theme } = useTheme();

  return (
    <View style={styles.root}>
      {showModes ? (
        // Slim text tabs, underlined when active: lighter than the icon tiles.
        <View style={[styles.tabs, { borderBottomColor: theme.cellBorder }]} accessibilityRole="tablist" accessibilityLabel={en.stats.modes.a11y}>
          {MODE_OPTIONS.map((option) => {
            const active = option.value === mode;
            return (
              <Pressable
                key={option.value}
                onPress={() => {
                  if (active) return;
                  playUiEffect('filterSmall');
                  onMode(option.value);
                }}
                style={[styles.tab, active && { borderBottomColor: theme.borderStrong }]}
                accessibilityRole="tab"
                aria-selected={active}
                accessibilityLabel={option.label}
              >
                <MaterialCommunityIcons
                  name={option.icon}
                  size={18}
                  color={active ? theme.borderStrong : theme.textMuted}
                />
                <Text
                  style={[styles.tabLabel, { color: active ? theme.borderStrong : theme.textMuted }, active && styles.tabLabelActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {periodInHeader ? null : (
        <StatsPeriodNav
          period={period}
          selected={selected}
          today={today}
          onPeriod={onPeriod}
          onShift={onShift}
          onGoToToday={onGoToToday}
        />
      )}
    </View>
  );
}

/**
 * One control: ‹ label ▾ ›. The label drops a Day / Week / Month menu; ↺ returns to the current
 * period. `inHeader` packs it tight for the page header's trailing slot.
 */
export function StatsPeriodNav({
  period,
  selected,
  today,
  onPeriod,
  onShift,
  onGoToToday,
  inHeader = false,
}: Pick<Props, 'period' | 'selected' | 'today' | 'onPeriod' | 'onShift' | 'onGoToToday'> & { inHeader?: boolean }) {
  const { colors: theme } = useTheme();
  const current = isCurrentPeriod(periodRange(period, selected), today);
  const buttonFill = { borderColor: theme.border, backgroundColor: withAlpha(theme.nightRaised, 0.62) };

  return (
      <View style={[styles.navRow, inHeader && styles.navRowHeader]}>
          <>
            {/* Same look as the header chips (border + raised fill): they read as buttons. */}
            <Pressable
              onPress={() => {
                playUiEffect('arrow');
                onShift(-1);
              }}
              hitSlop={6}
              style={({ pressed }) => [styles.round, buttonFill, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={en.stats.previous}
            >
              <MaterialCommunityIcons name="chevron-left" size={22} color={theme.text} />
            </Pressable>
            {/* Day / Week / Month drop down under the label, like on the Leaderboard. */}
            <PeriodPill
              label={periodLabel(period, selected, today, inHeader)}
              options={PERIOD_OPTIONS}
              value={period}
              onChange={onPeriod}
              accessibilityLabel={en.stats.periodA11y}
            />
            <Pressable
              onPress={() => {
                playUiEffect('arrow');
                onShift(1);
              }}
              hitSlop={6}
              disabled={current}
              style={({ pressed }) => [styles.round, buttonFill, current && styles.dim, pressed && !current && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={en.stats.next}
              aria-disabled={current}
            >
              <MaterialCommunityIcons name="chevron-right" size={22} color={theme.text} />
            </Pressable>
            {/* Back to the current period: a round button, never an extra line. */}
            {current ? null : (
              <View style={inHeader ? null : styles.backSlot}>
                <Pressable
                  onPress={() => {
                    playUiEffect('arrow');
                    onGoToToday();
                  }}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.round,
                    buttonFill,
                    { borderColor: withAlpha(theme.actionBright, 0.6) },
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={en.stats.backToCurrent(en.stats.thisPeriod[period])}
                >
                  <MaterialCommunityIcons name="restore" size={18} color={theme.actionBright} />
                </Pressable>
              </View>
            )}
          </>
      </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tab: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
    paddingVertical: space.xs + 2,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -StyleSheet.hairlineWidth,
  },
  tabLabel: { ...type.caption, fontFamily: rpgFont.hud },
  tabLabelActive: { fontFamily: rpgFont.hudMedium, fontWeight: '600' },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 34 },
  navRowHeader: { justifyContent: 'flex-end', gap: 4 },
  round: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.94 }] },
  // Pinned right so the centred control does not shift when it appears.
  backSlot: { position: 'absolute', right: 0 },
  dim: { opacity: 0.3 },
});
