import type { EpochMs } from '../types';

/**
 * App Blocker model (ARCHITECTURE.md §7). Everything here is plain data: the DB stores it, the
 * domain derives the desired native rules from it, and the native module enforces those rules.
 */

/** User preferences, stored as one JSON value in `settings` (`blocker.config`). */
export interface BlockerConfig {
  /** Master switch: off releases every rule this app owns. */
  enabled: boolean;
  /** First-visit onboarding done (or skipped with "Maybe later"). */
  onboardingDone: boolean;
  defaultDurationMin: number;
  /** Derived on read: true when at least one family blocks during Pomodoro (`BlockerSelection.duringPomodoro`). */
  duringPomodoro: boolean;
  /** Also block during Pomodoro breaks (off by default). */
  duringBreaks: boolean;
  /** Global switch for recurring schedules (each schedule also has its own switch). */
  schedulesEnabled: boolean;
  /** Local minute of day at which daily usage allowances reset (0 = midnight). */
  limitResetMinute: number;
  notifications: BlockerNotificationPrefs;
}

export interface BlockerNotificationPrefs {
  sessionStart: boolean;
  sessionEnd: boolean;
  limitWarnings: boolean;
  upcomingSchedule: boolean;
}

/**
 * A set of apps chosen by the user. On Android `packages` holds package names; on iOS the
 * selection is an opaque `FamilyActivitySelection` kept natively under the same `id`, and only the
 * counts are known to JavaScript.
 */
export interface BlockerSelection {
  id: string;
  name: string;
  packages: readonly string[];
  appCount: number;
  categoryCount: number;
  domainCount: number;
  /** Shown as a family in App Blocker (its own apps, schedules, limit and "block now"). */
  isFamily: boolean;
  /** A family that also blocks during Pomodoro focus (and breaks, when that setting is on). */
  duringPomodoro: boolean;
  /** MaterialCommunityIcons name chosen for the seal's card; null keeps the default seal icon. */
  icon: string | null;
  updatedAt: EpochMs;
}

export interface BlockerSchedule {
  id: string;
  name: string;
  /** ISO weekdays of the *start* of each occurrence (bit iso-1). */
  weekdaysMask: number;
  /** Local minutes of day. `endMinute <= startMinute` means the block ends the next day. */
  startMinute: number;
  endMinute: number;
  selectionId: string;
  enabled: boolean;
  /** "Stop this occurrence": the schedule is ignored until this instant. */
  skipUntil: EpochMs | null;
}

export interface BlockerLimit {
  id: string;
  selectionId: string;
  limitMin: number;
  enabled: boolean;
}

export type BlockerSessionStatus = 'active' | 'completed' | 'ended_early' | 'failed';

/** A manual blocking session (Pomodoro-owned blocking lives on `sessions.blocking_requested`). */
export interface BlockerSession {
  id: string;
  selectionId: string;
  status: BlockerSessionStatus;
  startedAt: EpochMs;
  plannedEndAt: EpochMs;
  endedAt: EpochMs | null;
  appCount: number;
  nativeConfirmed: boolean;
  failureDetail: string | null;
}

/** Who owns a native restriction. A rule only ever releases what its own owner applied. */
export type RuleOwner =
  | { kind: 'manual'; sessionId: string }
  | { kind: 'pomodoro'; sessionId: string; selectionId?: string }
  | { kind: 'break'; startedAt: EpochMs; selectionId?: string }
  | { kind: 'schedule'; scheduleId: string }
  | { kind: 'limit'; limitId: string };

/**
 * One restriction handed to the native module. The native side evaluates time itself (alarms,
 * DeviceActivity schedules), so expiry never depends on JavaScript running.
 */
export type NativeRule =
  | { id: string; kind: 'window'; selectionId: string; packages: string[]; startAt: EpochMs; endAt: EpochMs }
  | {
      id: string;
      kind: 'weekly';
      selectionId: string;
      packages: string[];
      /** ISO weekdays (1 = Monday) on which an occurrence starts. */
      weekdays: number[];
      startMinute: number;
      endMinute: number;
      skipUntil: EpochMs | null;
    }
  | {
      id: string;
      kind: 'dailyLimit';
      selectionId: string;
      packages: string[];
      limitMin: number;
      resetMinute: number;
      warnAtPercent: number;
    };

export type BlockerPermission = 'screenTime' | 'usageAccess' | 'overlay' | 'exactAlarm' | 'notifications';

export type BlockerUnavailableReason = 'platform' | 'moduleMissing' | 'osTooOld' | 'entitlementMissing';

/** What the platform can do, read from the native module (never assumed in JS). */
export interface BlockerCapabilities {
  platform: 'ios' | 'android' | 'web';
  available: boolean;
  unavailableReason: BlockerUnavailableReason | null;
  /** Android: the app can list launchable apps with names and icons. */
  canListApps: boolean;
  /** iOS: apps are chosen with the system picker (opaque tokens, no names in JS). */
  usesSystemPicker: boolean;
  supportsSchedules: boolean;
  supportsUsageLimits: boolean;
  /** Per-app usage durations can be read back into the app (Android only). */
  canReadUsage: boolean;
}

export interface BlockerAuthorization {
  /** Permissions still missing for enforcement. Empty = ready. */
  missing: BlockerPermission[];
  /** Missing but optional (e.g. exact alarms: schedules start late without it). */
  degraded: BlockerPermission[];
}

/** Read from the native side after every sync. JS never infers "blocked" on its own. */
export interface NativeBlockState {
  /** Rule ids the OS is enforcing right now. */
  enforcedRuleIds: string[];
  /** Rule ids accepted and armed (e.g. future schedule occurrences). */
  armedRuleIds: string[];
  /** Per-rule errors reported by the native side. */
  errors: { ruleId: string | null; message: string }[];
  checkedAt: EpochMs;
}

export type BlockerStatus =
  | 'notConfigured'
  | 'disabled'
  | 'permissionRequired'
  | 'unavailable'
  | 'active'
  | 'paused'
  | 'scheduled'
  | 'idle';
