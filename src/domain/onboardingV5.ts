import { PRODUCT } from '../config/product';
import type { CampaignQuest } from './campaigns';
import { categoryForFights, type FightId } from './onboardingPlan';

const V5 = PRODUCT.onboarding.v5;

/** A Player's rank, from E (just awakened) to S. */
export const PLAYER_RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
export type PlayerRank = (typeof PLAYER_RANKS)[number];

/**
 * The rank a level reads as: the highest rank whose first level (`rankLevels`) has been reached.
 * Below level 1 (not yet awakened) there is no rank.
 */
export function playerRank(level: number, rankLevels: readonly number[] = V5.rankLevels): PlayerRank | null {
  if (!Number.isFinite(level) || level < (rankLevels[0] ?? 1)) return null;
  let rank: PlayerRank | null = null;
  PLAYER_RANKS.forEach((candidate, index) => {
    const from = rankLevels[index];
    if (from !== undefined && level >= from) rank = candidate;
  });
  return rank;
}

/** Milliseconds left before the next local midnight: when the daily quest resets. */
export function msUntilMidnight(now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, midnight.getTime() - now.getTime());
}

/** `ms` as "HH:MM:SS", for the daily quest's countdown. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

export const PREPARATION_NOW_ID = 'prep-now';

/**
 * The "Player preparation" daily quest of the run: one thing the player can do right now (the
 * quest that awakens them), the first quest of the domain they train first, and a focus target.
 */
export function preparationQuests(
  fights: readonly FightId[],
  titles: { now: string; focus: string; fight: (id: FightId) => string },
): CampaignQuest[] {
  const lead = fights[0] ?? categoryForFights(fights);
  const category = PRODUCT.categories.fixed.find((item) => item.id === lead);
  return [
    { id: PREPARATION_NOW_ID, title: titles.now, icon: 'cup-water', kind: 'check' },
    { id: `prep-${lead}`, title: titles.fight(lead), icon: category?.icon ?? 'star-four-points', kind: 'check' },
    {
      id: 'prep-focus',
      title: titles.focus,
      icon: 'timer-sand',
      kind: 'metric',
      metric: 'focus_minutes',
      target: V5.preparationFocusMin,
    },
  ];
}
