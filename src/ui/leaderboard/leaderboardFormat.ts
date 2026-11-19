import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { LeaderboardEntry, LeaderboardMetric } from '../../domain/leaderboard';
import { en, formatDurationCompact } from '../../i18n/en';

export type LeaderboardIcon = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const METRIC_ICONS: Record<LeaderboardMetric, LeaderboardIcon> = {
  power: 'lightning-bolt',
  focus: 'timer-sand',
  consistency: 'fire',
  discipline: 'cellphone-off',
};

const t = en.leaderboard;

/** The big number on a row and its small unit underneath. */
export function metricDisplay(entry: LeaderboardEntry, metric: LeaderboardMetric): { value: string; unit: string } {
  switch (metric) {
    case 'power':
      return { value: t.powerValue(entry.power), unit: t.powerUnit };
    case 'focus':
      return { value: formatDurationCompact(entry.focusSec), unit: t.metrics.focus };
    case 'consistency':
      return { value: t.days(entry.activeDays, entry.periodDays), unit: t.metrics.consistency };
    case 'discipline':
      return {
        value: entry.screenAvgSec === null ? t.noScreen : formatDurationCompact(entry.screenAvgSec),
        unit: t.perDay(''),
      };
  }
}

export const screenLabel = (entry: Pick<LeaderboardEntry, 'screenAvgSec'>) =>
  entry.screenAvgSec === null ? t.noScreen : t.perDay(formatDurationCompact(entry.screenAvgSec));

export const ROMAN = ['I', 'II', 'III'] as const;
