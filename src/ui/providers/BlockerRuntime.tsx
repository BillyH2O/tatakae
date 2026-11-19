import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { getActiveBlockerSession } from '../../db/repositories';
import { useDb } from '../../hooks/useDb';
import { useNow } from '../../hooks/useNow';
import { useQuery } from '../../hooks/useQuery';
import { reconcileBlocker } from '../../services/blockerService';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { useTheme } from '../theme/ThemeProvider';

const SECOND_MS = 1000;

/**
 * Keeps the App Blocker's stored state aligned with the native side: on launch, when the app
 * returns to the foreground (permissions may have changed, the native side may have expired a
 * block), when the theme changes (the shield paints with its colors), and when the manual session
 * reaches its planned end while the app is open. Expiry itself
 * never depends on this component: the OS lifts restrictions on its own.
 */
export function BlockerRuntime() {
  const db = useDb();
  const running = useRef(false);
  const manual = useQuery(['blocker'], getActiveBlockerSession).data ?? null;
  const { themeId } = useTheme();

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      await reconcileBlocker(db, systemClock, newId);
    } catch (error) {
      console.warn('App Blocker reconcile failed', error);
    } finally {
      running.current = false;
    }
  }, [db]);

  useEffect(() => {
    void run();
  }, [run, themeId]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run();
    });
    return () => subscription.remove();
  }, [run]);

  const now = useNow(SECOND_MS, manual !== null);
  const expired = manual !== null && now >= manual.plannedEndAt;
  useEffect(() => {
    if (expired) void run();
  }, [expired, run]);

  return null;
}
