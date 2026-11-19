/**
 * UI sound-effect palette.
 *
 * To swap a sound, change only the `require(...)` path on that role.
 * Drop new clips in `assets/song/effect` and point the role at the new file.
 * Several roles can share one file until you add more clips.
 */
export const effectPalette = {
  /** Playback level for every effect (0 = mute, 1 = full). */
  volume: 0.85,
  tracks: {
    /** Ghost / secondary presses. */
    button: require('../../../assets/song/effect/click-menu-modern-interface-select-small-01-230473.mp3'),
    /** Primary actions: save, start, apply. */
    confirm: require('../../../assets/song/effect/click-menu-modern-interface-select-large-230474.mp3'),
    /** Cancel, deny, danger. */
    cancel: require('../../../assets/song/effect/alert-menu-modern-interface-deny-small-230476.mp3'),
    /** Large mode switch: stats Summary / Pomodoro / Habits, quests Daily / Special. */
    filterLarge: require('../../../assets/song/effect/click-menu-modern-interface-select-medium-230477.mp3'),
    /** Small filters: day / week / month, category chips, theme chips. */
    filterSmall: require('../../../assets/song/effect/click-menu-modern-interface-select-small-02-230475.mp3'),
    /** Footer tab change. */
    tab: require('../../../assets/song/effect/select-menu.mp3'),
    /** Header and labeled back buttons. */
    back: require('../../../assets/song/effect/click-menu-modern-interface-select-small-01-230473.mp3'),
    /** Focus setup "work theme" tiles. */
    workTheme: require('../../../assets/song/effect/click-menu-modern-interface-select-medium-230477.mp3'),
    /** Carousel and filter chevrons (work theme, quest categories, stats period). */
    arrow: require('../../../assets/song/effect/click-menu-modern-interface-select-small-02-230475.mp3'),
    /** A dialog opens (pause, confirm, theme match, pickers). */
    popup: require('../../../assets/song/effect/mini-ui-window-open-03-614737.mp3'),
    /** Pomodoro session pause control (RunningView). */
    pomodoroPause: require('../../../assets/song/effect/pause-button.mp3'),
    /** A skill-tree step is marked done. */
    unlock: require('../../../assets/song/effect/unlock-game-notification-253.wav'),
  },
} as const;

export type EffectId = keyof typeof effectPalette.tracks;
