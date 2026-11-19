import { useCallback } from 'react';

import type { SqlDb } from '../db/SqlDb';
import { loadCampaignBoard, loadCampaignView } from '../services/campaignService';
import { systemClock } from '../services/clock';
import type { DataTopic } from '../services/dataEvents';
import { useQuery } from './useQuery';

/** Every write that can move a campaign day: ticks, timer, blocker, habits, journal, XP. */
const TOPICS: DataTopic[] = ['campaigns', 'xp', 'sessions', 'quests', 'journal', 'blocker'];

const loadBoard = (db: SqlDb) => loadCampaignBoard(db, systemClock);

/** Joined, open and finished campaigns, measured on local data (Quests > Event). */
export function useCampaignBoard() {
  return useQuery(TOPICS, loadBoard);
}

/** One campaign (`null` when it is neither joined nor live any more). */
export function useCampaignView(campaignId: string) {
  const load = useCallback((db: SqlDb) => loadCampaignView(db, systemClock, campaignId), [campaignId]);
  return useQuery(TOPICS, load, `campaign:${campaignId}`);
}
