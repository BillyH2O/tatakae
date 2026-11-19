import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, Text } from 'react-native';

import { PRODUCT } from '../../config/product';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import {
  enableNotifications,
  getHabitReminderSummary,
  getNotificationStatus,
  type NotificationStatus,
  requestExactAlarm,
  syncAllNotifications,
} from '../../services/notificationService';
import { Button } from '../../ui/components/Button';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { ListGroup, ListRow, ListValueRow } from '../../ui/components/ListRow';
import { SettingsSection } from '../../ui/components/SettingsSection';
import { useSettingsScreenStyles } from '../../ui/settings/useSettingsScreenStyles';

function statusLabel(status: NotificationStatus): string {
  if (!status.supported) return en.notifications.statusUnavailable;
  if (status.permission === 'granted') return en.notifications.statusGranted;
  return status.permission === 'denied' ? en.notifications.statusDenied : en.notifications.statusUndetermined;
}

export default function SettingsNotificationsScreen() {
  const db = useDb();
  const styles = useSettingsScreenStyles();
  const [status, setStatus] = useState<NotificationStatus | null>(null);
  const [busy, run] = useSingleFlight();
  const summary = useQuery(['quests', 'notifications'], getHabitReminderSummary).data;

  const refresh = useCallback(async () => {
    setStatus(await getNotificationStatus());
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = () =>
      void getNotificationStatus().then((next) => {
        if (mounted) setStatus(next);
      });
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  if (!status) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.notifications.title} showBack />
        <Text style={styles.muted}>…</Text>
      </ScrollView>
    );
  }

  const needsPermission = status.supported && status.permission !== 'granted';
  const cap = PRODUCT.notifications.maxHabitReminders;

  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <FeatureScreenHeader title={en.notifications.title} showBack />
      <SettingsSection title={en.notifications.status}>
        <ListGroup>
          <ListValueRow icon="bell-outline" label={en.notifications.status} value={statusLabel(status)} />
          {status.exactAlarm !== 'notApplicable' ? (
            <ListValueRow
              icon="alarm"
              label={en.notifications.exactAlarm}
              value={
                status.exactAlarm === 'granted'
                  ? en.notifications.exactAlarmGranted
                  : en.notifications.exactAlarmDenied
              }
              separated
            />
          ) : null}
          {needsPermission && status.permission === 'denied' ? (
            <ListRow
              icon="cog-outline"
              label={en.notifications.openSystemSettings}
              separated
              showChevron
              onPress={() => void Linking.openSettings()}
            />
          ) : null}
          {status.exactAlarm === 'denied' ? (
            <ListRow
              icon="alarm-check"
              label={en.notifications.exactAlarmButton}
              separated
              showChevron={false}
              onPress={() =>
                void run(async () => {
                  await requestExactAlarm();
                  await syncAllNotifications(db, systemClock);
                  await refresh();
                })
              }
            />
          ) : null}
        </ListGroup>
      </SettingsSection>
      {status.supported && status.permission === 'granted' && summary ? (
        <Text style={styles.muted}>{en.notifications.reminderCount(summary.scheduled)}</Text>
      ) : null}
      <Text style={styles.muted}>{en.notifications.explainTimer}</Text>
      <Text style={styles.muted}>{en.notifications.explainReminders}</Text>
      {summary && summary.skipped > 0 ? (
        <Text style={styles.warning}>{en.notifications.reminderCapWarning(summary.skipped, cap)}</Text>
      ) : null}
      {needsPermission && status.permission === 'undetermined' ? (
        <Button
          label={en.notifications.enable}
          loading={busy}
          onPress={() => void run(async () => setStatus(await enableNotifications(db, systemClock)))}
        />
      ) : null}
    </ScrollView>
  );
}
