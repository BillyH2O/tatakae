/** Keys stored in the `settings` table (JSON values). */
export const SETTINGS_KEYS = {
  timerDefaultFocusMin: 'timer.defaultFocusMin',
  timerDefaultBreakMin: 'timer.defaultBreakMin',
  timerKeepScreenOn: 'timer.keepScreenOn',
  /** App Blocker preferences (`BlockerConfig`, merged over defaults). */
  blockerConfig: 'blocker.config',
  /** Icon on journal cards: the day's mood face or its main theme (`JournalCardIcon`). */
  journalCardIcon: 'journal.cardIcon',
} as const;
