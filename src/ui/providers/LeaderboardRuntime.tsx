import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useDatabaseMode } from '../../hooks/useDatabaseMode';
import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';
import { type DataTopic, dataEvents } from '../../services/dataEvents';
import { pushLeaderboard } from '../../services/leaderboardService';

/** Writes that can move the player's row: measured focus, name or photo, screen time, level. */
const RANK_TOPICS: readonly DataTopic[] = ['sessions', 'profile', 'screenTime', 'xp'];

/**
 * Keeps the joined player's world-leaderboard row current: on launch, back in the foreground and
 * after writes that can move it (the service spaces the sends). Nothing in demo mode.
 */
export function LeaderboardRuntime() {
  const db = useDb();
  const { isDemo } = useDatabaseMode();
  const running = useRef(false);

  const push = useCallback(async () => {
    if (isDemo || running.current) return;
    running.current = true;
    try {
      await pushLeaderboard(db, systemClock);
    } catch (error) {
      console.warn('Leaderboard push failed', error);
    } finally {
      running.current = false;
    }
  }, [db, isDemo]);

  useEffect(() => {
    void push();
  }, [push]);

  useEffect(
    () =>
      dataEvents.subscribe((topics) => {
        if (topics.some((topic) => RANK_TOPICS.includes(topic))) void push();
      }),
    [push],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void push();
    });
    return () => subscription.remove();
  }, [push]);

  return null;
}
