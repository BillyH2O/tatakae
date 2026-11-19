import type { SqlDb } from '../db/SqlDb';
import { systemClock } from '../services/clock';
import { loadQuestBoard } from '../services/questBoardService';
import { useQuery } from './useQuery';

const load = (db: SqlDb) => loadQuestBoard(db, systemClock);

/** The quest board, measured again after every write that can move a quest (`QuestBoardRuntime` pays them). */
export function useQuestBoard() {
  return useQuery(['xp', 'sessions', 'quests', 'journal', 'blocker', 'questBoard'], load);
}

/** This week's XP quests done (earned) out of all of them, for the Home summary. */
export function useWeeklyQuestCount(): { done: number; total: number } | undefined {
  const board = useQuestBoard().data;
  if (!board) return undefined;
  const done = board.weekly.filter((item) => item.progress.status === 'claimed' || item.progress.status === 'ready').length;
  return { done, total: board.weekly.length };
}
