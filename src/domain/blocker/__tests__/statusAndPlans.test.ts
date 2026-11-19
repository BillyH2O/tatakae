import { maskFromWeekdays } from '../../habits';
import { planBlockerNotifications } from '../notifications';
import { blockerStatus, isRuleEnforced, type StatusInput } from '../status';
import type { BlockerConfig, BlockerSchedule } from '../types';
import { blockerSessionXp } from '../xp';

const MIN = 60_000;

const config: BlockerConfig = {
  enabled: true,
  onboardingDone: true,
  defaultDurationMin: 60,
  duringPomodoro: true,
  duringBreaks: false,
  schedulesEnabled: true,
  limitResetMinute: 0,
  notifications: { sessionStart: false, sessionEnd: true, limitWarnings: true, upcomingSchedule: true },
};

describe('blocker status', () => {
  const base: StatusInput = {
    config,
    capabilities: {
      platform: 'android',
      available: true,
      unavailableReason: null,
      canListApps: true,
      usesSystemPicker: false,
      supportsSchedules: true,
      supportsUsageLimits: true,
      canReadUsage: true,
    },
    authorization: { missing: [], degraded: [] },
    hasSelection: true,
    native: { enforcedRuleIds: [], armedRuleIds: [], errors: [], checkedAt: 0 },
    pomodoroPaused: false,
    hasArmedSchedules: false,
  };

  it('derives each status, "active" only from the native state', () => {
    expect(blockerStatus({ ...base, capabilities: { ...base.capabilities, available: false } })).toBe('unavailable');
    expect(blockerStatus({ ...base, config: { ...config, onboardingDone: false } })).toBe('notConfigured');
    expect(blockerStatus({ ...base, hasSelection: false })).toBe('notConfigured');
    expect(blockerStatus({ ...base, config: { ...config, enabled: false } })).toBe('disabled');
    expect(blockerStatus({ ...base, authorization: { missing: ['overlay'], degraded: [] } })).toBe('permissionRequired');
    expect(blockerStatus({ ...base, native: { ...base.native!, enforcedRuleIds: ['manual:x'] } })).toBe('active');
    expect(blockerStatus({ ...base, pomodoroPaused: true })).toBe('paused');
    expect(blockerStatus({ ...base, hasArmedSchedules: true })).toBe('scheduled');
    expect(blockerStatus(base)).toBe('idle');
    // Revoked permission while rules exist: never "active", even with a stale enforced list.
    expect(
      blockerStatus({
        ...base,
        authorization: { missing: ['usageAccess'], degraded: [] },
        native: { ...base.native!, enforcedRuleIds: ['manual:x'] },
      }),
    ).toBe('permissionRequired');
    expect(isRuleEnforced(null, 'manual:x')).toBe(false);
  });
});

describe('blocker notification plan', () => {
  const schedule: BlockerSchedule = {
    id: 's',
    name: 'Morning',
    weekdaysMask: maskFromWeekdays([1]),
    startMinute: 5,
    endMinute: 120,
    selectionId: 'default',
    enabled: true,
    skipUntil: null,
  };

  it('plans the session end and a weekly alert before each occurrence (wrapping to the previous day)', () => {
    const slots = planBlockerNotifications({
      config,
      manual: {
        id: 'm',
        selectionId: 'default',
        status: 'active',
        startedAt: 0,
        plannedEndAt: 10 * MIN,
        endedAt: null,
        appCount: 1,
        nativeConfirmed: true,
        failureDetail: null,
      },
      schedules: [schedule],
      now: 0,
      leadMin: 10,
      maxUpcoming: 14,
    });
    expect(slots).toEqual([
      { key: 'blocker:end:m', type: 'sessionEnd', sessionId: 'm', atMs: 10 * MIN },
      // Monday 00:05 − 10 min = Sunday 23:55 → expo weekday 1 (Sunday).
      { key: 'blocker:up:s:7:1435', type: 'upcoming', scheduleId: 's', expoWeekday: 1, hour: 23, minute: 55 },
    ]);
  });

  it('respects preferences and the cap', () => {
    const everyDay = { ...schedule, weekdaysMask: 127 };
    const off = { ...config, notifications: { ...config.notifications, upcomingSchedule: false } };
    expect(planBlockerNotifications({ config: off, manual: null, schedules: [everyDay], now: 0, leadMin: 10, maxUpcoming: 14 })).toEqual([]);
    expect(
      planBlockerNotifications({ config, manual: null, schedules: [everyDay, { ...everyDay, id: 't' }], now: 0, leadMin: 10, maxUpcoming: 9 }),
    ).toHaveLength(9);
  });
});

describe('blocker XP', () => {
  it('rewards free minutes only, never minutes already rewarded as focus', () => {
    const blocked = { start: 0, end: 60 * MIN };
    expect(blockerSessionXp(blocked, [], 0.5)).toBe(30);
    expect(blockerSessionXp(blocked, [{ start: 10 * MIN, end: 40 * MIN }], 0.5)).toBe(15);
    // Overlapping focus intervals are counted once.
    expect(
      blockerSessionXp(blocked, [
        { start: 10 * MIN, end: 40 * MIN },
        { start: 30 * MIN, end: 50 * MIN },
      ], 1),
    ).toBe(20);
    expect(blockerSessionXp(blocked, [], 0)).toBe(0);
  });
});
