import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { scoreDisplay } from '../../domain/scores';
import { addDays, weekDays, weekStart } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { en, formatDayLong, formatWeekRange } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { mixHex } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';

const WEEKS_BEFORE = 26;
const WEEKS_AFTER = 8;
const BUBBLE = 36;
const RING = 3;

export interface QuestCalendarSpan {
  from: LocalDate;
  to: LocalDate;
  weeks: LocalDate[];
}

/** Mondays from `WEEKS_BEFORE` weeks ago through `WEEKS_AFTER` weeks ahead. */
export function questCalendarWeeks(today: LocalDate): QuestCalendarSpan {
  const anchor = weekStart(today);
  const from = addDays(anchor, -WEEKS_BEFORE * 7);
  const count = WEEKS_BEFORE + WEEKS_AFTER + 1;
  const weeks = Array.from({ length: count }, (_, index) => addDays(from, index * 7));
  const last = weeks[count - 1] ?? from;
  return { from, to: addDays(last, 6), weeks };
}

interface Props {
  weeks: readonly LocalDate[];
  today: LocalDate;
  selected: LocalDate;
  /** Missing dates and null both paint as an empty day. */
  ratios: ReadonlyMap<LocalDate, number | null>;
  onSelect: (date: LocalDate) => void;
  /** Days after this one cannot be selected. */
  latest?: LocalDate;
  weekA11y?: (range: string) => string;
  dayA11y?: (day: string, percent: number | null) => string;
  /** Arc colour of the progress ring. `productivity`: red → amber → green with the ratio. `palette`: theme accent. */
  tone?: 'productivity' | 'palette';
}

/** One bubble per weekday. Swipe to move a week. The selected day uses the active-filter fill; the ring fills with that day's ratio. */
export function QuestWeekCalendar({
  weeks,
  today,
  selected,
  ratios,
  onSelect,
  latest,
  weekA11y = en.quests.weekCalendar.weekA11y,
  dayA11y = en.quests.weekCalendar.dayA11y,
  tone = 'productivity',
}: Props) {
  const { palette } = useTheme();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const initialIndex = Math.max(0, weeks.findIndex((week) => week === weekStart(today)));
  const pageRef = useRef(initialIndex);
  const placed = useRef(false);
  const [pageWidth, setPageWidth] = useState(0);
  const [visibleWeek, setVisibleWeek] = useState(() => weekStart(today));
  const range = formatWeekRange(visibleWeek, addDays(visibleWeek, 6));
  const visibleIndex = weeks.findIndex((week) => week === visibleWeek);
  const atStart = visibleIndex <= 0;
  const atEnd = visibleIndex < 0 || visibleIndex >= weeks.length - 1;

  const shiftWeek = (delta: -1 | 1) => {
    const next = visibleIndex + delta;
    const week = weeks[next];
    if (!week || pageWidth <= 0) return;
    playUiEffect('arrow');
    pageRef.current = next;
    setVisibleWeek(week);
    scrollRef.current?.scrollTo({ x: next * pageWidth, animated: true });
  };

  useEffect(() => {
    if (pageWidth <= 0) return;
    scrollRef.current?.scrollTo({ x: pageRef.current * pageWidth, animated: false });
    const frame = requestAnimationFrame(() => {
      placed.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [pageWidth]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!placed.current || pageWidth <= 0) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
    const week = weeks[index];
    if (!week) return;
    pageRef.current = index;
    setVisibleWeek((current) => (current === week ? current : week));
  };

  return (
    <View style={styles.root} accessibilityLabel={weekA11y(range)}>
      <View style={styles.rangeRow}>
        <Pressable
          onPress={() => shiftWeek(-1)}
          disabled={atStart}
          hitSlop={8}
          style={styles.arrow}
          accessibilityRole="button"
          accessibilityLabel={en.home.calendar.previousWeek}
          aria-disabled={atStart}
        >
          <MaterialCommunityIcons name="chevron-left" size={22} color={atStart ? palette.textFaint : palette.text} />
        </Pressable>
        <Text style={[styles.range, { color: palette.textMuted }]} accessibilityRole="header">
          {range}
        </Text>
        <Pressable
          onPress={() => shiftWeek(1)}
          disabled={atEnd}
          hitSlop={8}
          style={styles.arrow}
          accessibilityRole="button"
          accessibilityLabel={en.home.calendar.nextWeek}
          aria-disabled={atEnd}
        >
          <MaterialCommunityIcons name="chevron-right" size={22} color={atEnd ? palette.textFaint : palette.text} />
        </Pressable>
      </View>
      <View onLayout={(event) => setPageWidth(event.nativeEvent.layout.width)}>
        {pageWidth > 0 ? (
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={32}
            onScroll={onScroll}
            accessibilityLabel={en.quests.weekCalendar.stripA11y}
            accessibilityHint={en.quests.calendarLegend}
          >
            {weeks.map((week) => (
              <View
                key={week}
                style={[styles.page, { width: pageWidth }]}
                accessibilityElementsHidden={week !== visibleWeek}
                importantForAccessibility={week === visibleWeek ? 'auto' : 'no-hide-descendants'}
                aria-hidden={week !== visibleWeek}
              >
                {weekDays(week).map((date, index) => (
                  <DayBubble
                    key={date}
                    date={date}
                    weekday={(en.weekdays.short[index] ?? '').slice(0, 1)}
                    ratio={ratios.get(date) ?? null}
                    isToday={date === today}
                    selected={date === selected}
                    locked={latest !== undefined && date > latest}
                    dayA11y={dayA11y}
                    tone={tone}
                    onPress={() => onSelect(date)}
                  />
                ))}
              </View>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.placeholder} />
        )}
      </View>
      {selected !== today ? (
        <Text style={[styles.selected, { color: palette.text }]}>{formatDayLong(selected)}</Text>
      ) : null}
    </View>
  );
}

function DayBubble({
  date,
  weekday,
  ratio,
  isToday,
  selected,
  locked,
  dayA11y,
  tone,
  onPress,
}: {
  date: LocalDate;
  weekday: string;
  ratio: number | null;
  isToday: boolean;
  selected: boolean;
  locked: boolean;
  dayA11y: (day: string, percent: number | null) => string;
  tone: 'productivity' | 'palette';
  onPress: () => void;
}) {
  const { colors: theme } = useTheme();
  const active = selected && !locked;
  const ink = locked ? theme.textFaint : active ? theme.text : theme.textMuted;
  const percent = ratio === null ? null : scoreDisplay(ratio * 100);
  const label = dayA11y(formatDayLong(date), percent);

  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      style={styles.cell}
      accessibilityRole="button"
      accessibilityLabel={isToday ? `${label}, ${en.quests.today}` : label}
      aria-selected={active} aria-disabled={locked}
    >
      <Text
        style={[styles.weekday, { color: ink }, active && styles.weekdayActive]}
        maxFontSizeMultiplier={1.3}
      >
        {weekday}
      </Text>
      <View style={[styles.bubble, { backgroundColor: active ? theme.selected : theme.night }]}>
        <ProgressRing
          ratio={ratio}
          track={active ? theme.borderStrong : theme.border}
          arc={
            tone === 'palette'
              ? theme.secondary
              : outlineColor(theme.productivity.low, theme.productivity.mid, theme.productivity.high, ratio ?? 0)
          }
        />
        <Text style={[styles.day, { color: ink }]} maxFontSizeMultiplier={1.3}>
          {String(Number(date.slice(-2)))}
        </Text>
      </View>
    </Pressable>
  );
}

/** Bubble outline as a progress bar: a hairline track, then an arc from 12 o'clock clockwise for the day's ratio. */
function ProgressRing({ ratio, track, arc }: { ratio: number | null; track: string; arc: string }) {
  const radius = (BUBBLE - RING) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = ratio === null ? 0 : Math.min(1, Math.max(0, ratio));
  const center = BUBBLE / 2;
  return (
    <Svg width={BUBBLE} height={BUBBLE} style={[StyleSheet.absoluteFill, styles.ring]} pointerEvents="none">
      <Circle cx={center} cy={center} r={radius} stroke={track} strokeWidth={1.5} fill="none" />
      {filled > 0 ? (
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={arc}
          strokeWidth={RING}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - filled)}
        />
      ) : null}
    </Svg>
  );
}

/** Productivity outline: 0 is red, halfway is amber, 1 is green. */
function outlineColor(low: string, mid: string, high: string, ratio: number): string {
  const scaled = Math.min(1, Math.max(0, ratio)) * 2;
  if (scaled <= 1) return mixHex(low, mid, scaled);
  return mixHex(mid, high, scaled - 1);
}

const styles = StyleSheet.create({
  root: { gap: space.sm, width: '100%' },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  arrow: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  range: { flex: 1,
    ...type.caption,
    textAlign: 'center',
    fontFamily: rpgFont.hudMedium,
    fontWeight: '600',
  },
  page: { flexDirection: 'row', alignItems: 'center' },
  placeholder: { height: BUBBLE + 22 },
  cell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: 2,
  },
  weekday: { ...type.caption, fontWeight: '600' },
  weekdayActive: { fontWeight: '700' },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Start the arc at 12 o'clock (SVG circles start at 3 o'clock).
  ring: { transform: [{ rotate: '-90deg' }] },
  day: {
    ...type.caption,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    fontFamily: rpgFont.hudMedium,
  },
  selected: {
    ...type.caption,
    textAlign: 'center',
    fontFamily: rpgFont.hud,
  },
});
