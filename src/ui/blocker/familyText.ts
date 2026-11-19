import { isOpenEnded } from '../../domain/blocker/duration';
import { weekdaysFromMask } from '../../domain/habits';
import { crossesMidnight, formatMinuteOfDay } from '../../domain/blocker/schedule';
import type { BlockerSchedule } from '../../domain/blocker/types';
import { en, formatClock, formatDurationCompact, formatTimeOfDay } from '../../i18n/en';
import type { BlockerFamilyView } from '../../services/blockerService';

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function describeDays(mask: number): string {
  const days = weekdaysFromMask(mask);
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && days.every((day) => day <= 5)) return 'Weekdays';
  if (days.length === 2 && days.includes(6) && days.includes(7)) return 'Weekends';
  return days.map((day) => SHORT_DAYS[day - 1] ?? '').join(' ');
}

/** "Weekdays · 09:00–12:00". */
export function describeSchedule(schedule: BlockerSchedule): string {
  const range = en.blocker.schedules.range(
    formatMinuteOfDay(schedule.startMinute),
    formatMinuteOfDay(schedule.endMinute),
    crossesMidnight(schedule),
  );
  return `${describeDays(schedule.weekdaysMask)} · ${range}`;
}

/** Ring of the seal medallion: filling while a timed block runs, full while sealed, none when open. */
export function familyProgress(family: BlockerFamilyView, now: number): number | null {
  const manual = family.manual;
  if (manual && !isOpenEnded(manual)) {
    return Math.min(1, Math.max(0, (now - manual.startedAt) / (manual.plannedEndAt - manual.startedAt)));
  }
  return manual || family.activeUntil !== null ? 1 : null;
}

/** What makes the seal block besides its lock, as short tags for its card. */
export function familyTriggers(family: BlockerFamilyView): { icon: 'timer-outline' | 'calendar-clock'; label: string }[] {
  const tags: { icon: 'timer-outline' | 'calendar-clock'; label: string }[] = [];
  if (family.duringPomodoro) tags.push({ icon: 'timer-outline', label: en.blocker.families.focusTag });
  const schedules = family.schedules.filter((schedule) => schedule.enabled);
  const only = schedules.length === 1 ? schedules[0] : undefined;
  if (only) tags.push({ icon: 'calendar-clock', label: only.name });
  else if (schedules.length > 1) tags.push({ icon: 'calendar-clock', label: en.blocker.families.schedulesTag(schedules.length) });
  return tags;
}

/** One line under a family name: what it does now, or when it acts next. */
export function familyStatus(family: BlockerFamilyView, now: number): string {
  if (family.manual && isOpenEnded(family.manual)) return en.blocker.families.sealedUntilOpened;
  if (family.manual) return `${formatClock((family.manual.plannedEndAt - now) / 1000)} · ${en.blocker.families.activeUntil(formatTimeOfDay(family.manual.plannedEndAt))}`;
  if (family.activeUntil !== null) return en.blocker.families.activeUntil(formatTimeOfDay(family.activeUntil));
  const first = family.schedules.find((schedule) => schedule.enabled);
  if (first) return describeSchedule(first);
  if (family.duringPomodoro) return en.blocker.families.duringPomodoro;
  if (family.limit?.enabled) return en.blocker.families.limit(formatDurationCompact(family.limit.limitMin * 60));
  return en.blocker.families.manualOnly;
}
