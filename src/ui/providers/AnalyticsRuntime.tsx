import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';

import { getProfile } from '../../db/repositories';
import { daysBetween, toLocalDate } from '../../domain/time/localDate';
import { useDatabaseMode } from '../../hooks/useDatabaseMode';
import { useDb } from '../../hooks/useDb';
import { en } from '../../i18n/en';
import { analyticsAvailable, getAnalyticsConsent, initAnalytics, setAnalyticsConsent } from '../../services/analytics';
import { systemClock } from '../../services/clock';
import { SessionFocusModal } from '../components/SessionFocusModal';
import { useTutorial } from '../tour/useTutorial';

const t = en.analytics;

/**
 * Starts the anonymous analytics when the player already agreed, and asks once otherwise: after
 * the onboarding and the guided tour, on a main screen, never in demo mode. Nothing is sent
 * before the answer (`services/analytics.ts`).
 */
export function AnalyticsRuntime() {
  const db = useDb();
  const pathname = usePathname();
  const { isDemo } = useDatabaseMode();
  const tutorial = useTutorial();
  const [ask, setAsk] = useState(false);
  const [daysSinceStart, setDaysSinceStart] = useState(0);

  useEffect(() => {
    void initAnalytics(db).catch(() => undefined);
  }, [db]);

  const onMainScreen = !pathname.startsWith('/onboarding') && !pathname.startsWith('/auth/');
  const ready = analyticsAvailable() && !isDemo && onMainScreen && tutorial.loaded && !tutorial.pending;

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    void Promise.all([getAnalyticsConsent(db), getProfile(db)]).then(([consent, profile]) => {
      if (!alive || consent !== null || !profile) return;
      setDaysSinceStart(Math.max(0, daysBetween(profile.startLocalDate, toLocalDate(systemClock.now()))));
      setAsk(true);
    }, () => undefined);
    return () => {
      alive = false;
    };
  }, [db, ready]);

  const answer = (granted: boolean) => {
    setAsk(false);
    void setAnalyticsConsent(db, systemClock, granted, { daysSinceStart }).catch(() => undefined);
  };

  return (
    <SessionFocusModal
      visible={ask}
      badgeIcon="chart-line"
      title={t.askTitle}
      body={t.askBody}
      // Closing without choosing is a "no": asked once, never nagged.
      onClose={() => answer(false)}
      actions={[
        { label: t.yes, variant: 'primary', onPress: () => answer(true) },
        { label: t.no, variant: 'ghost', onPress: () => answer(false) },
      ]}
    />
  );
}
