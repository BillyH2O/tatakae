import type { ImageSource } from 'expo-image';

import type { FightId, FoeId, HeroClassId, MomentId } from '../../domain/onboardingPlan';

/** Painted RPG objects (192 px, transparent) that stand for each onboarding answer. */
const ICON = {
  battery: require('../../../assets/icons/onboarding/battery.webp') as ImageSource,
  book: require('../../../assets/icons/onboarding/book.webp') as ImageSource,
  briefcase: require('../../../assets/icons/onboarding/briefcase.webp') as ImageSource,
  check: require('../../../assets/icons/onboarding/check.webp') as ImageSource,
  compass: require('../../../assets/icons/onboarding/compass.webp') as ImageSource,
  cross: require('../../../assets/icons/onboarding/cross.webp') as ImageSource,
  dawn: require('../../../assets/icons/onboarding/dawn.webp') as ImageSource,
  dumbbell: require('../../../assets/icons/onboarding/dumbbell.webp') as ImageSource,
  flame: require('../../../assets/icons/onboarding/flame.webp') as ImageSource,
  flower: require('../../../assets/icons/onboarding/flower.webp') as ImageSource,
  growth: require('../../../assets/icons/onboarding/growth.webp') as ImageSource,
  hourglass: require('../../../assets/icons/onboarding/hourglass.webp') as ImageSource,
  lightning: require('../../../assets/icons/onboarding/lightning.webp') as ImageSource,
  moon: require('../../../assets/icons/onboarding/moon.webp') as ImageSource,
  noScreen: require('../../../assets/icons/onboarding/no-screen.webp') as ImageSource,
  notes: require('../../../assets/icons/onboarding/notes.webp') as ImageSource,
  oak: require('../../../assets/icons/onboarding/oak.webp') as ImageSource,
  peaks: require('../../../assets/icons/onboarding/peaks.webp') as ImageSource,
  pencil: require('../../../assets/icons/onboarding/pencil.webp') as ImageSource,
  screen: require('../../../assets/icons/onboarding/screen.webp') as ImageSource,
  scroll: require('../../../assets/icons/onboarding/scroll.webp') as ImageSource,
  shield: require('../../../assets/icons/onboarding/shield.webp') as ImageSource,
  spellbook: require('../../../assets/icons/onboarding/spellbook.webp') as ImageSource,
  sprout: require('../../../assets/icons/onboarding/sprout.webp') as ImageSource,
  sun: require('../../../assets/icons/onboarding/sun.webp') as ImageSource,
  sunset: require('../../../assets/icons/onboarding/sunset.webp') as ImageSource,
  sword: require('../../../assets/icons/onboarding/sword.webp') as ImageSource,
  trophy: require('../../../assets/icons/onboarding/trophy.webp') as ImageSource,
};

export const PLAN_ICON = {
  perDay: ICON.hourglass,
  days: ICON.sun,
  session: ICON.flame,
  weekly: ICON.growth,
} as const;

/** One painted object per fixed domain. */
export const FIGHT_ICON: Record<FightId, ImageSource> = {
  health: ICON.dumbbell,
  learning: ICON.book,
  work: ICON.briefcase,
  relationships: ICON.flower,
  creativity: ICON.pencil,
  mind: ICON.moon,
  finances: ICON.growth,
  home: ICON.shield,
};

export const FOE_ICON: Record<FoeId, ImageSource> = {
  phone: ICON.screen,
  delay: ICON.hourglass,
  energy: ICON.battery,
  quit: ICON.cross,
  start: ICON.compass,
};

/** The screen-time insight: the phone, switched off. */
export const SCREEN_ICON = ICON.noScreen;

export const MOMENT_ICON: Record<MomentId, ImageSource> = {
  morning: ICON.dawn,
  afternoon: ICON.sun,
  evening: ICON.sunset,
  night: ICON.moon,
};

export const CLASS_ICON: Record<HeroClassId, ImageSource> = {
  scholar: ICON.scroll,
  artisan: ICON.pencil,
  sage: ICON.spellbook,
  warrior: ICON.sword,
};

/** "Why do you fight" suggestions, in order: finish what I start, people counting on me, pride. */
export const WHY_SUGGESTION_ICONS: readonly ImageSource[] = [ICON.check, ICON.shield, ICON.trophy];
export const whySuggestionIcon = (index: number): ImageSource => WHY_SUGGESTION_ICONS[index] ?? ICON.flame;

/** Home stats under Start focus, drawn with the same painted objects as the onboarding. */
export const HOME_METRIC_ICON = {
  screen: ICON.screen,
  focus: ICON.hourglass,
  streak: ICON.flame,
  quests: ICON.scroll,
} as const;
