import type { BreakKind } from '../domain/timer/pomodoroCycle';

/** Keys stored in the `app_state` table (JSON values). */
export const APP_STATE_KEYS = {
  priorityMission: 'priorityMission',
  occurrencesEnsuredThrough: 'occurrencesEnsuredThrough',
  pendingSummarySessionId: 'pendingSummarySessionId',
  activeBreak: 'activeBreak',
  /** Pomodoro cycle in progress (`PomodoroCycle`): rounds done, plan, quest target. */
  pomodoroCycle: 'pomodoroCycle',
  /** True once the system permission prompt has been shown (it is only asked in context, once). */
  notificationPermissionAsked: 'notificationPermissionAsked',
  /** Set at the end of the demo seeding (only ever written in the demo database). */
  demoSeededAt: 'demoSeededAt',
  /** Home screen layout experiment (`'1'` … `'3'`). */
  homeLayoutVariant: 'homeLayoutVariant',
  homeLandscapeUri: 'homeLandscapeUri',
  /** Photo the user picked as their focus session backdrop. */
  focusCustomBackgroundUri: 'focusCustomBackgroundUri',
  homeSoundEnabled: 'homeSoundEnabled',
  homeDockWash: 'homeDockWash',
  /** Home drawn as usual (`classic`) or in the onboarding's System windows (`system`). */
  homeDisplayMode: 'homeDisplayMode',
  /** Default focus ambient loop (`AmbienceId`). */
  defaultAmbienceId: 'defaultAmbienceId',
  /** Ambient loop volume 0..1. */
  defaultAmbienceVolume: 'defaultAmbienceVolume',
  /** UI sound effects (button clicks…) on/off. */
  effectsEnabled: 'effectsEnabled',
  /** UI sound effects volume 0..1. */
  effectsVolume: 'effectsVolume',
  /** Banner look of the Training menu cards (`BannerStyle`). */
  trainingBannerStyle: 'trainingBannerStyle',
  /** Training menu shown as cards or as the immersive map (`TrainingView`). */
  trainingView: 'trainingView',
  /** Card positions the user dragged on the Training map (fractions of the art, by feature id). v2: second village art. */
  trainingWorldSpots: 'trainingWorldSpots.v2',
  /** Local day the "My why" page was last opened (`LocalDate`); the journal asks for it once a day. */
  whyReadOn: 'whyReadOn',
  /** Banner look of the competence cards (`BannerStyle`). */
  competenceBannerStyle: 'competenceBannerStyle',
  /** Banner look of the quest cards (`BannerStyle`). */
  questBannerStyle: 'questBannerStyle',
  /** Guided tour of Home after onboarding (`TutorialStatus`: `'pending'` until finished or skipped). */
  tutorial: 'tutorial',
  /**
   * Daily quests forged by the v2 onboarding (`string[]`), waiting for the "same time tomorrow?"
   * reminder offered after the first fight won; removed once the player answers.
   */
  firstFightReminder: 'firstFightReminder',
  /** Tabs whose one-time tip was dismissed (`TabHintId[]`); cleared when the tour is replayed. */
  tabHintsSeen: 'tabHintsSeen',
  /** Last copy of the admin's limited-time quests (`EventQuestCache`), kept for offline use. */
  eventQuests: 'eventQuests',
  /** Last copy of the admin's campaigns (`CampaignCache`), kept for offline use. */
  campaigns: 'campaigns',
  /** Campaign quests turned into habits from a recap: `{ [campaignId]: questId[] }`. */
  campaignKeptQuests: 'campaignKeptQuests',
  /** World leaderboard membership on this device (`LeaderboardMembership`). */
  leaderboard: 'leaderboard',
  /** Last copy of each leaderboard board (`LeaderboardCaches`), kept for offline use. */
  leaderboardBoards: 'leaderboardBoards',
  /** Players blocked on this phone (`BlockedPlayer[]`), hidden from every board. Not synced. */
  leaderboardBlocked: 'leaderboardBlocked',
  /** Anonymous analytics answer: `'granted' | 'denied'`; absent until the player answers. Not synced. */
  analyticsConsent: 'analyticsConsent',
} as const;

/** Where the guided tour of Home stands. */
export type TutorialStatus = 'pending' | 'done';

/** Tabs that show a one-time tip on their first visit. */
export type TabHintId = 'training' | 'stats' | 'profile';

/** Keys of the single scheduled notifications (`scheduled_notifications.key`). */
export const NOTIFICATION_KEYS = {
  sessionEnd: 'session-end',
  breakEnd: 'break-end',
} as const;

/** A short break in progress. Never counted as focus, never creates a session. */
export interface ActiveBreak {
  startedAt: number;
  durationSec: number;
  /** Set when the break belongs to a pomodoro cycle. */
  kind?: BreakKind;
}

export type PriorityMission =
  | { kind: 'task'; id: string }
  | { kind: 'habit'; id: string };
