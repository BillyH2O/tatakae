import { asLocalDate as d } from '../../time/localDate';
import { maskFromWeekdays } from '../../habits';
import {
  crossesMidnight,
  findScheduleConflict,
  isScheduleBlocking,
  nextOccurrenceStart,
  occurrenceAt,
  occurrenceOn,
  parseTimeOfDay,
  scheduleLengthMin,
  schedulesOverlap,
  validateSchedule,
} from '../schedule';
import type { BlockerSchedule } from '../types';

const at = (y: number, m: number, day: number, h: number, min = 0) => new Date(y, m - 1, day, h, min).getTime();
const HOUR = 3_600_000;

function schedule(partial: Partial<BlockerSchedule>): BlockerSchedule {
  return {
    id: 's1',
    name: 'Test',
    weekdaysMask: 127,
    startMinute: 9 * 60,
    endMinute: 12 * 60,
    selectionId: 'default',
    enabled: true,
    skipUntil: null,
    ...partial,
  };
}

const LIMITS = { maxNameLength: 32, minLengthMin: 15 };

describe('blocker schedules', () => {
  // 2026-10-22 is a Thursday.
  it('is active inside a same-day window only', () => {
    const work = schedule({ weekdaysMask: maskFromWeekdays([1, 2, 3, 4, 5]) });
    expect(isScheduleBlocking(work, at(2026, 10, 22, 9, 0))).toBe(true);
    expect(isScheduleBlocking(work, at(2026, 10, 22, 11, 59))).toBe(true);
    expect(isScheduleBlocking(work, at(2026, 10, 22, 12, 0))).toBe(false);
    expect(isScheduleBlocking(work, at(2026, 10, 24, 10, 0))).toBe(false); // Saturday
  });

  it('crosses midnight: the occurrence that started yesterday still blocks this morning', () => {
    const evening = schedule({ startMinute: 20 * 60, endMinute: 7 * 60 });
    expect(crossesMidnight(evening)).toBe(true);
    expect(scheduleLengthMin(evening)).toBe(11 * 60);
    expect(isScheduleBlocking(evening, at(2026, 10, 22, 23, 30))).toBe(true);
    expect(isScheduleBlocking(evening, at(2026, 10, 23, 6, 59))).toBe(true);
    expect(isScheduleBlocking(evening, at(2026, 10, 23, 7, 0))).toBe(false);
    expect(occurrenceAt(evening, at(2026, 10, 23, 3, 0))).toEqual({
      start: at(2026, 10, 22, 20, 0),
      end: at(2026, 10, 23, 7, 0),
    });
  });

  it('uses the weekday of the start: a Friday-night block continues on Saturday', () => {
    const fridayNight = schedule({ weekdaysMask: maskFromWeekdays([5]), startMinute: 22 * 60, endMinute: 2 * 60 });
    expect(isScheduleBlocking(fridayNight, at(2026, 10, 24, 1, 0))).toBe(true);
    expect(isScheduleBlocking(fridayNight, at(2026, 10, 25, 1, 0))).toBe(false);
  });

  it('follows the wall clock across DST changes (Europe/Paris)', () => {
    const night = schedule({ startMinute: 60, endMinute: 4 * 60 });
    const autumn = occurrenceOn(night, d('2026-10-25'));
    const spring = occurrenceOn(night, d('2026-03-29'));
    expect(autumn && autumn.end - autumn.start).toBe(4 * HOUR); // 01:00 → 04:00 with one hour repeated
    expect(spring && spring.end - spring.start).toBe(2 * HOUR); // one hour skipped
  });

  it('ignores a disabled schedule and a skipped occurrence until it ends', () => {
    const evening = schedule({ startMinute: 20 * 60, endMinute: 23 * 60 });
    const now = at(2026, 10, 22, 21, 0);
    expect(isScheduleBlocking({ ...evening, enabled: false }, now)).toBe(false);
    const skipped = { ...evening, skipUntil: at(2026, 10, 22, 23, 0) };
    expect(isScheduleBlocking(skipped, now)).toBe(false);
    expect(isScheduleBlocking(skipped, at(2026, 10, 23, 20, 30))).toBe(true); // next occurrence runs
  });

  it('finds the next occurrence start', () => {
    const work = schedule({ weekdaysMask: maskFromWeekdays([1]) });
    expect(nextOccurrenceStart(work, at(2026, 10, 22, 10, 0))).toBe(at(2026, 10, 26, 9, 0));
    expect(nextOccurrenceStart(schedule({ weekdaysMask: 0 }), at(2026, 10, 22, 10, 0))).toBeNull();
  });

  it('validates input', () => {
    const ok = { name: 'Work', weekdaysMask: 31, startMinute: 540, endMinute: 720 };
    expect(validateSchedule(ok, LIMITS)).toBeNull();
    expect(validateSchedule({ ...ok, weekdaysMask: 0 }, LIMITS)).toBe('noDays');
    expect(validateSchedule({ ...ok, endMinute: 540 }, LIMITS)).toBe('sameTimes');
    expect(validateSchedule({ ...ok, endMinute: 1440 }, LIMITS)).toBe('invalidTime');
    expect(validateSchedule({ ...ok, endMinute: 550 }, LIMITS)).toBe('tooShort');
    expect(validateSchedule({ ...ok, startMinute: 1435, endMinute: 5 }, LIMITS)).toBe('tooShort');
    expect(validateSchedule({ ...ok, name: 'x'.repeat(40) }, LIMITS)).toBe('nameTooLong');
  });

  it('detects overlaps, including a night block spilling into a morning block', () => {
    const night = schedule({ startMinute: 22 * 60, endMinute: 8 * 60 });
    const morning = schedule({ startMinute: 7 * 60, endMinute: 9 * 60 });
    const afternoon = schedule({ startMinute: 14 * 60, endMinute: 16 * 60 });
    expect(schedulesOverlap(night, morning, d('2026-10-19'))).toBe(true);
    expect(schedulesOverlap(night, afternoon, d('2026-10-19'))).toBe(false);
  });

  it('finds a conflicting schedule of the same seal only', () => {
    const weekdays = maskFromWeekdays([1, 2, 3, 4, 5]);
    const work = schedule({ id: 'work', name: 'Work', weekdaysMask: weekdays });
    const other = schedule({ id: 'gym', selectionId: 'games', weekdaysMask: weekdays });
    const ref = d('2026-10-19');
    const draft = { id: null, selectionId: 'default', weekdaysMask: maskFromWeekdays([3]), startMinute: 10 * 60, endMinute: 11 * 60 };
    expect(findScheduleConflict(draft, [work, other], ref)).toBe(work);
    // Another seal at the same time is fine.
    expect(findScheduleConflict({ ...draft, selectionId: 'games2' }, [work], ref)).toBeNull();
    // Same hours on a free day, or back to back, is fine.
    expect(findScheduleConflict({ ...draft, weekdaysMask: maskFromWeekdays([6]) }, [work], ref)).toBeNull();
    expect(findScheduleConflict({ ...draft, startMinute: 12 * 60, endMinute: 13 * 60 }, [work], ref)).toBeNull();
    // A schedule never conflicts with itself while edited.
    expect(findScheduleConflict({ ...draft, id: 'work' }, [work], ref)).toBeNull();
  });

  it('parses HH:MM', () => {
    expect(parseTimeOfDay('09:30')).toBe(570);
    expect(parseTimeOfDay('7:05')).toBe(425);
    expect(parseTimeOfDay('24:00')).toBeNull();
    expect(parseTimeOfDay('9h')).toBeNull();
  });
});
