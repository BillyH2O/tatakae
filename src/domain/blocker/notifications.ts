import { maskHasWeekday } from '../habits';
import type { EpochMs, IsoWeekday } from '../types';
import { isOpenEnded } from './duration';
import type { BlockerConfig, BlockerSchedule, BlockerSession } from './types';

const MINUTES_PER_DAY = 24 * 60;
const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;

export type BlockerNotificationSlot =
  | { key: string; type: 'sessionEnd'; sessionId: string; atMs: EpochMs }
  | { key: string; type: 'upcoming'; scheduleId: string; expoWeekday: number; hour: number; minute: number };

/**
 * App Blocker notifications to keep scheduled: the end of the active manual session, and a weekly
 * "starts soon" alert `leadMin` before each schedule occurrence (capped, iOS keeps at most 64).
 * Keys encode the trigger time, so editing a schedule replaces its alerts.
 */
export function planBlockerNotifications(input: {
  config: BlockerConfig;
  manual: BlockerSession | null;
  schedules: readonly BlockerSchedule[];
  now: EpochMs;
  leadMin: number;
  maxUpcoming: number;
}): BlockerNotificationSlot[] {
  const { config } = input;
  const slots: BlockerNotificationSlot[] = [];
  if (!config.enabled) return slots;

  const manual = input.manual;
  // A seal locked "until opened" has no end to announce.
  if (
    config.notifications.sessionEnd &&
    manual &&
    manual.status === 'active' &&
    manual.plannedEndAt > input.now &&
    !isOpenEnded(manual)
  ) {
    slots.push({ key: `blocker:end:${manual.id}`, type: 'sessionEnd', sessionId: manual.id, atMs: manual.plannedEndAt });
  }

  if (config.notifications.upcomingSchedule && config.schedulesEnabled) {
    let upcoming = 0;
    for (const schedule of input.schedules) {
      if (!schedule.enabled) continue;
      for (const day of [1, 2, 3, 4, 5, 6, 7] as const satisfies readonly IsoWeekday[]) {
        if (!maskHasWeekday(schedule.weekdaysMask, day)) continue;
        if (upcoming >= input.maxUpcoming) return slots;
        const minuteOfWeek =
          ((((day - 1) * MINUTES_PER_DAY + schedule.startMinute - input.leadMin) % MINUTES_PER_WEEK) + MINUTES_PER_WEEK) %
          MINUTES_PER_WEEK;
        const iso = Math.floor(minuteOfWeek / MINUTES_PER_DAY) + 1;
        const minuteOfDay = minuteOfWeek % MINUTES_PER_DAY;
        slots.push({
          key: `blocker:up:${schedule.id}:${iso}:${minuteOfDay}`,
          type: 'upcoming',
          scheduleId: schedule.id,
          expoWeekday: (iso % 7) + 1,
          hour: Math.floor(minuteOfDay / 60),
          minute: minuteOfDay % 60,
        });
        upcoming += 1;
      }
    }
  }
  return slots;
}
