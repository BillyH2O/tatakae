import { PRODUCT } from '../../config/product';
import type { CampaignQuest } from '../../domain/campaigns';
import { en } from '../../i18n/en';

const W = PRODUCT.campaigns.winterArc;
const q = en.onboarding.winterArc.quests;

/**
 * The Winter Arc's daily habits: shown in the onboarding and offered as the quests of a new
 * campaign in the admin form, so the real event carries the same list.
 * Screen time is a ticked quest: campaigns have no screen-time measure (yet).
 */
export const WINTER_ARC_QUESTS: readonly CampaignQuest[] = [
  { id: 'wa-sleep', title: q.sleep(W.bedBy), icon: 'weather-night', kind: 'check' },
  { id: 'wa-wake', title: q.wake(W.upBy), icon: 'weather-sunset-up', kind: 'check' },
  { id: 'wa-screen', title: q.screen(W.maxScreenH), icon: 'cellphone-off', kind: 'check' },
  { id: 'wa-focus', title: q.focus(W.minFocusMin), icon: 'timer-sand', kind: 'metric', metric: 'focus_minutes', target: W.minFocusMin },
  { id: 'wa-water', title: q.water(W.waterL), icon: 'water', kind: 'check' },
  { id: 'wa-call', title: q.call, icon: 'phone', kind: 'check' },
  { id: 'wa-shower', title: q.shower, icon: 'snowflake', kind: 'check' },
];

/** A live campaign is the Winter Arc when its title says so. */
export const isWinterArc = (title: string) => /winter\s*arc/i.test(title);
