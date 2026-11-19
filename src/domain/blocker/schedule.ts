import { maskHasWeekday } from '../habits';
import { addDays, isoWeekday, localInstant, toLocalDate } from '../time/localDate';
import type { EpochMs, Interval, IsoWeekday, LocalDate } from '../types';
import type { BlockerSchedule } from './types';

const MINUTES_PER_DAY = 24 * 60;

type ScheduleTiming = Pick<BlockerSchedule, 'weekdaysMask' | 'startMinute' | 'endMinute'>;

/** True when the block ends on the day after it starts (e.g. 20:00 → 07:00). */
export function crossesMidnight(schedule: Pick<BlockerSchedule, 'startMinute' | 'endMinute'>): boolean {
  return schedule.endMinute <= schedule.startMinute;
}

/** Nominal length in minutes (wall clock; a DST night is one hour shorter or longer in real time). */
export function scheduleLengthMin(schedule: Pick<BlockerSchedule, 'startMinute' | 'endMinute'>): number {
  const diff = schedule.endMinute - schedule.startMinute;
  return diff > 0 ? diff : diff + MINUTES_PER_DAY;
}

function atMinute(day: LocalDate, minute: number): EpochMs {
  return localInstant(day, Math.floor(minute / 60), minute % 60);
}

/**
 * The occurrence that *starts* on `day`, as real instants. Built from the local calendar, so it
 * stays right across DST changes and time-zone changes (it is recomputed from wall-clock values).
 */
export function occurrenceOn(schedule: ScheduleTiming, day: LocalDate): Interval | null {
  if (!maskHasWeekday(schedule.weekdaysMask, isoWeekday(day))) return null;
  const start = atMinute(day, schedule.startMinute);
  const endDay = crossesMidnight(schedule) ? addDays(day, 1) : day;
  const end = atMinute(endDay, schedule.endMinute);
  return end > start ? { start, end } : null;
}

/**
 * The occurrence containing `now`, if any: one that started today, or one that started yesterday
 * and crosses midnight. Ignores `enabled` and `skipUntil` (see `isScheduleBlocking`).
 */
export function occurrenceAt(schedule: ScheduleTiming, now: EpochMs): Interval | null {
  const today = toLocalDate(now);
  for (const day of [addDays(today, -1), today]) {
    const window = occurrenceOn(schedule, day);
    if (window && window.start <= now && now < window.end) return window;
  }
  return null;
}

/** Whether this schedule requires blocking at `now` (enabled, in an occurrence, not skipped). */
export function isScheduleBlocking(schedule: BlockerSchedule, now: EpochMs): boolean {
  if (!schedule.enabled) return false;
  if (schedule.skipUntil !== null && now < schedule.skipUntil) return false;
  return occurrenceAt(schedule, now) !== null;
}

/** Start of the next occurrence strictly after `now` (searches the coming 8 days). */
export function nextOccurrenceStart(schedule: ScheduleTiming, now: EpochMs): EpochMs | null {
  const today = toLocalDate(now);
  for (let offset = 0; offset <= 8; offset += 1) {
    const window = occurrenceOn(schedule, addDays(today, offset));
    if (window && window.start > now) return window.start;
  }
  return null;
}

export type ScheduleInputError = 'noDays' | 'sameTimes' | 'invalidTime' | 'nameTooLong' | 'tooShort';

export function validateSchedule(
  input: Pick<BlockerSchedule, 'name' | 'weekdaysMask' | 'startMinute' | 'endMinute'>,
  limits: { maxNameLength: number; minLengthMin: number },
): ScheduleInputError | null {
  if (input.name.trim().length > limits.maxNameLength) return 'nameTooLong';
  if (input.weekdaysMask <= 0 || input.weekdaysMask > 127) return 'noDays';
  const valid = (minute: number) => Number.isInteger(minute) && minute >= 0 && minute < MINUTES_PER_DAY;
  if (!valid(input.startMinute) || !valid(input.endMinute)) return 'invalidTime';
  if (input.startMinute === input.endMinute) return 'sameTimes';
  // iOS DeviceActivity refuses intervals shorter than 15 minutes; the same floor applies everywhere.
  if (scheduleLengthMin(input) < limits.minLengthMin) return 'tooShort';
  return null;
}

/** Two schedules overlap when some occurrence of one intersects some occurrence of the other. */
export function schedulesOverlap(a: ScheduleTiming, b: ScheduleTiming, reference: LocalDate): boolean {
  // One week of occurrences (plus the spill-over of the previous day) covers every combination.
  const windows = (schedule: ScheduleTiming) => {
    const list: Interval[] = [];
    for (let offset = -1; offset < 7; offset += 1) {
      const window = occurrenceOn(schedule, addDays(reference, offset));
      if (window) list.push(window);
    }
    return list;
  };
  const left = windows(a);
  const right = windows(b);
  return left.some((x) => right.some((y) => x.start < y.end && y.start < x.end));
}

/**
 * The schedule of the same seal whose period this one would share, if any. A seal cannot hold two
 * schedules over the same time (it would block twice for nothing); different seals may overlap.
 * `id` is the schedule being edited, which never conflicts with itself.
 */
export function findScheduleConflict<T extends ScheduleTiming & Pick<BlockerSchedule, 'id' | 'selectionId'>>(
  input: ScheduleTiming & { id: string | null; selectionId: string },
  schedules: readonly T[],
  reference: LocalDate,
): T | null {
  return (
    schedules.find(
      (other) => other.id !== input.id && other.selectionId === input.selectionId && schedulesOverlap(input, other, reference),
    ) ?? null
  );
}

/** Parses "HH:MM" into minutes of day; null when malformed. */
export function parseTimeOfDay(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatMinuteOfDay(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const ALL_WEEKDAYS: readonly IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];
