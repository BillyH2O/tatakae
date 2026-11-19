import type { Tracking } from './tracking';

/** Calendar day in the user's local time zone, formatted `YYYY-MM-DD`. */
export type LocalDate = string & { readonly __brand: 'LocalDate' };

/** Milliseconds since the Unix epoch (UTC instant). */
export type EpochMs = number;

export interface Interval {
  start: EpochMs;
  end: EpochMs;
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type DayGoal =
  | { kind: 'goal'; minutes: number }
  | { kind: 'rest' }
  | { kind: 'none' };

export interface DailyGoalVersion {
  weekday: IsoWeekday;
  effectiveFrom: LocalDate;
  goalMin: number | null;
  isRest: boolean;
}

export interface WeeklyGoalVersion {
  effectiveFrom: LocalDate;
  goalMin: number | null;
}

export interface DayFocus {
  localDate: LocalDate;
  focusedSec: number;
}

export interface Profile {
  displayName: string;
  avatarUri: string | null;
  startLocalDate: LocalDate;
  whySlogan: string;
  whyDetail: string;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

/** A photo on "My why". The lowest `sortOrder` is the cover. */
export interface WhyPhoto {
  id: string;
  uri: string;
  sortOrder: number;
  createdAt: EpochMs;
}

/** Day mood, worst to best. The SQL CHECK of migration 011 lists the same values. */
export const JOURNAL_MOODS = ['awful', 'bad', 'okay', 'good', 'great'] as const;
export type JournalMood = (typeof JOURNAL_MOODS)[number];

/** Main theme of a day, in display order. The SQL CHECK of migration 015 lists the same values. */
export const JOURNAL_THEMES = ['progress', 'gratitude', 'challenge', 'learning', 'wellbeing', 'relationships'] as const;
export type JournalTheme = (typeof JOURNAL_THEMES)[number];

/** Which icon a journal card shows for its day. */
export type JournalCardIcon = 'mood' | 'theme';

/** The four written parts of a day, in display order. */
export const JOURNAL_FIELDS = ['ideas', 'wentWell', 'wentBadly', 'toImprove'] as const;
export type JournalField = (typeof JOURNAL_FIELDS)[number];

/** What the user writes for one day, before it is stored. */
export type JournalDraft = {
  mood: JournalMood | null;
  energy: number | null;
  mainTheme: JournalTheme | null;
} & Record<JournalField, string>;

/** One reflection for a local calendar day. */
export interface JournalDay extends JournalDraft {
  localDate: LocalDate;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
  archivedAt: EpochMs | null;
}

export interface XpTransaction {
  id: string;
  sourceKey: string;
  sessionId: string | null;
  amount: number;
  ruleVersion: string;
  createdAt: EpochMs;
}

export type TaskPriority = 0 | 1 | 2;
export type TaskStatus = 'open' | 'done' | 'archived';

export interface Task {
  id: string;
  title: string;
  color: string;
  icon: string;
  /** Background image: library key (`lib:…`) or a photo in app storage; null / absent = automatic wallpaper. */
  image?: string | null;
  categoryId: string | null;
  dueDate: LocalDate | null;
  priority: TaskPriority;
  status: TaskStatus;
  completedAt: EpochMs | null;
  completedLocalDate: LocalDate | null;
  /** Units logged toward `tracking.target`. A done task may still store 0 from before progress existed. */
  progress: number;
  tracking: Tracking;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

export type SessionMode = 'countdown' | 'stopwatch';
export type SessionStatus = 'running' | 'paused' | 'completed' | 'stopped' | 'discarded';
export type StopReason = 'interrupted' | 'tired' | 'quest_done' | 'other';

export interface Session {
  id: string;
  source: 'timer' | 'manual';
  mode: SessionMode | null;
  status: SessionStatus;
  plannedSec: number | null;
  startedAt: EpochMs;
  endedAt: EpochMs | null;
  lastSeenAt: EpochMs | null;
  focusedSec: number | null;
  stopReason: StopReason | null;
  categoryId: string | null;
  taskId: string | null;
  habitOccurrenceId: string | null;
  blockingRequested: boolean;
  finalizedAt: EpochMs | null;
}

export interface SessionPause {
  id: string;
  sessionId: string;
  startedAt: EpochMs;
  endedAt: EpochMs | null;
}

export type HabitStatus = 'active' | 'archived';
export type OccurrenceStatus = 'pending' | 'done';
/** `build`: a habit to take up. `quit`: one to give up, like an addiction (checked on each day held). */
export type HabitPolarity = 'build' | 'quit';

export interface Habit {
  id: string;
  title: string;
  /** Hex color chosen by the user (always a palette color, see `resolveHabitStyle`). */
  color: string;
  /** MaterialCommunityIcons key chosen by the user. */
  icon: string;
  /** Background image: library key (`lib:…`) or a photo in app storage; null / absent = automatic wallpaper. */
  image?: string | null;
  categoryId: string | null;
  weekdaysMask: number;
  reminderTime: string | null;
  status: HabitStatus;
  polarity: HabitPolarity;
  startLocalDate: LocalDate;
  archivedLocalDate: LocalDate | null;
  tracking: Tracking;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

export type WhyStepResourceKind = 'link' | 'video' | 'document' | 'audio';

export interface WhyStepResource {
  id: string;
  stepId: string;
  label: string;
  url: string;
  kind: WhyStepResourceKind;
  sortOrder: number;
}

export interface WhyStepSubtask {
  id: string;
  stepId: string;
  title: string;
  done: boolean;
  sortOrder: number;
}

export interface WhyStep {
  id: string;
  objectiveId: string;
  title: string;
  /** MaterialCommunityIcons name; empty shows the state glyph. */
  icon: string;
  detail: string;
  done: boolean;
  sortOrder: number;
  resources: WhyStepResource[];
  subtasks: WhyStepSubtask[];
}

export interface WhyObjective {
  id: string;
  domainId: string;
  title: string;
  /** Own icon, color and image; null falls back to the flag, the category color and a wallpaper. */
  icon: string | null;
  color: string | null;
  image: string | null;
  sortOrder: number;
  steps: WhyStep[];
}

export interface WhyDomain {
  id: string;
  name: string;
  /** MaterialCommunityIcons name, chosen like a quest category icon. */
  icon: string;
  color: string;
  sortOrder: number;
  objectives: WhyObjective[];
}

export interface HabitOccurrence {
  id: string;
  habitId: string;
  localDate: LocalDate;
  status: OccurrenceStatus;
  completedAt: EpochMs | null;
  /** Units logged toward the habit target for this day. */
  progress: number;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}
