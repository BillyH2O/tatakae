import { useCallback } from 'react';

import type { SqlDb } from '../../db/SqlDb';
import { useActiveSession } from '../../hooks/useActiveSession';
import { useQuestProgress } from '../../hooks/useHome';
import { useQuery } from '../../hooks/useQuery';
import { useToday } from '../../hooks/useToday';
import { getBlockerConfig, getBlockerProvider, getNativeBlockState } from '../../services/blockerService';
import { journalDayStatus, journalStepsLeft } from '../../services/journalService';
import type { TrainingFeatureId } from './catalog';

/** What the village reflects: each flag lights its landmark. */
export interface TrainingWorldState {
  /** App Blocker switched on: a shield around the robot. */
  shield: boolean;
  /** Apps blocked right now: the shield beats harder. */
  blocking: boolean;
  /** Today's journal entry complete: the book glows. */
  journalDone: boolean;
  /** "My why" read today: the central crystal shines. */
  whyRead: boolean;
  /** A focus session running: the hourglass blazes. */
  focusing: boolean;
  /** Every quest of the day done: a blue light on the quest sheets. */
  questsDone: boolean;
}

async function loadBlockerGlow(db: SqlDb): Promise<{ enabled: boolean; blocking: boolean }> {
  const config = await getBlockerConfig(db);
  if (!config.enabled) return { enabled: false, blocking: false };
  const capabilities = await getBlockerProvider().getCapabilities();
  const native = capabilities.available ? await getNativeBlockState() : null;
  return { enabled: true, blocking: (native?.enforcedRuleIds.length ?? 0) > 0 };
}

/** Badge counts per Training feature (absent when there is nothing to count) and the village state. */
export function useTrainingStatus(): {
  badges: Partial<Record<TrainingFeatureId, number>>;
  world: TrainingWorldState;
} {
  const today = useToday();
  const quests = useQuestProgress(today, today);
  const journalFetcher = useCallback((db: SqlDb) => journalDayStatus(db, today), [today]);
  const journal = useQuery(['journal'], journalFetcher).data;
  const blocker = useQuery(['blocker', 'settings'], loadBlockerGlow).data;
  const session = useActiveSession().data;

  const questsLeft = quests ? quests.habits.remaining + quests.missions.remaining : undefined;
  const questsDoneCount = quests ? quests.habits.done + quests.missions.done : 0;

  return {
    badges: {
      quests: questsLeft,
      journal: journal ? journalStepsLeft(journal) : undefined,
    },
    world: {
      shield: blocker?.enabled ?? false,
      blocking: blocker?.blocking ?? false,
      journalDone: journal?.entryDone ?? false,
      whyRead: journal?.whyRead ?? false,
      focusing: session?.session.status === 'running',
      questsDone: questsLeft === 0 && questsDoneCount > 0,
    },
  };
}
