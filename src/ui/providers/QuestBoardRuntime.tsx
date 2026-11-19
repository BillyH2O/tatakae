import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';
import { type DataTopic, dataEvents } from '../../services/dataEvents';
import { newId } from '../../services/ids';
import { awardCampaigns, refreshCampaigns } from '../../services/campaignService';
import { awardCompletedQuests, refreshEventQuests } from '../../services/questBoardService';

/** Writes that can complete an XP quest ('xp' itself is left out: paying a quest emits it). */
const QUEST_TOPICS: readonly DataTopic[] = ['sessions', 'quests', 'journal', 'blocker', 'questBoard', 'campaigns'];

/**
 * Pays XP quests and campaign days automatically: on launch, back in the foreground, and after every write that can
 * move one. Nobody ticks an XP quest by hand, so it can only be earned by measured activity.
 */
export function QuestBoardRuntime() {
  const db = useDb();
  const running = useRef(false);
  const again = useRef(false);

  const award = useCallback(async () => {
    if (running.current) {
      // A write landed during a run: measure once more when it ends.
      again.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        again.current = false;
        await awardCompletedQuests(db, systemClock, newId);
        await awardCampaigns(db, systemClock, newId);
      } while (again.current);
    } catch (error) {
      console.warn('XP quest award failed', error);
    } finally {
      running.current = false;
    }
  }, [db]);

  useEffect(() => {
    void award();
    // The admin's limited-time quests; a new copy emits 'questBoard', which awards again.
    refreshEventQuests(db, systemClock).catch((error: unknown) => console.warn('Event quest refresh failed', error));
    // The admin's campaigns; a new copy emits 'campaigns', which awards again.
    refreshCampaigns(db, systemClock).catch((error: unknown) => console.warn('Campaign refresh failed', error));
  }, [award, db]);

  useEffect(
    () =>
      dataEvents.subscribe((topics) => {
        if (topics.some((topic) => QUEST_TOPICS.includes(topic))) void award();
      }),
    [award],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void award();
    });
    return () => subscription.remove();
  }, [award]);

  return null;
}
