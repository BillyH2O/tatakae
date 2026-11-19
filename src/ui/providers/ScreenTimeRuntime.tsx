import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { PRODUCT } from '../../config/product';
import { useDb } from '../../hooks/useDb';
import { systemClock } from '../../services/clock';
import { syncScreenTime } from '../../services/screenTimeService';

const MIN_MS = 60_000;

/**
 * Stores measured screen time (Android): the last week at launch (Android forgets older events),
 * then yesterday and today when the app comes back to the foreground and every few minutes while
 * it stays there. Does nothing where screen time cannot be measured.
 */
export function ScreenTimeRuntime() {
  const db = useDb();
  const running = useRef(false);
  const fullDone = useRef(false);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      const days = fullDone.current ? PRODUCT.screenTime.quickSyncDays : PRODUCT.screenTime.syncDays;
      // A full read only counts once it succeeded (usage access may be granted later).
      if (await syncScreenTime(db, systemClock, days)) fullDone.current = true;
    } catch (error) {
      console.warn('Screen time sync failed', error);
    } finally {
      running.current = false;
    }
  }, [db]);

  useEffect(() => {
    void run();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void run();
    }, PRODUCT.screenTime.refreshMin * MIN_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [run]);

  return null;
}
