import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import type { SqlDb } from '../../../db/SqlDb';
import { useQuery } from '../../../hooks/useQuery';
import { en, formatDuration } from '../../../i18n/en';
import { loadBlockerHistory, loadBlockerStats } from '../../../services/blockerService';
import { systemClock } from '../../../services/clock';
import { blockerHistoryRow } from '../../../ui/blocker/blockerHistoryRow';
import { Button } from '../../../ui/components/Button';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { ListGroup, ListValueRow } from '../../../ui/components/ListRow';
import { SettingsSection } from '../../../ui/components/SettingsSection';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { space } from '../../../ui/theme/tokens';

const loadRecords = (db: SqlDb) => loadBlockerStats(db, systemClock);

/**
 * Blocking history and all-time records. Charts per day, week and month live in the Blocker tab
 * of Statistics; enforced blocking time is neither device usage nor every focus minute.
 */
export default function BlockerHistoryScreen() {
  const styles = useSettingsScreenStyles();
  const [historySize, setHistorySize] = useState<number>(PRODUCT.blocker.historyPageSize);

  const view = useQuery(['blocker', 'sessions'], loadRecords).data;
  const historyFetcher = useCallback((db: SqlDb) => loadBlockerHistory(db, systemClock, historySize), [historySize]);
  const history = useQuery(['blocker', 'sessions'], historyFetcher).data;

  return (
    <ScrollView contentContainerStyle={styles.featurePage}>
      <FeatureScreenHeader title={en.blocker.history.title} showBack />
      <SettingsSection title={en.blocker.history.title}>
        {history && history.length === 0 ? <Text style={styles.muted}>{en.blocker.history.empty}</Text> : null}
        {history && history.length > 0 ? (
          <ListGroup>
            {history.map((item, index) => {
              const row = blockerHistoryRow(item);
              return <ListValueRow key={row.key} label={row.title} value={row.value} separated={index > 0} />;
            })}
          </ListGroup>
        ) : null}
        {history && history.length >= historySize ? (
          <Button
            label={en.blocker.history.loadMore}
            variant="ghost"
            onPress={() => setHistorySize((size) => size + PRODUCT.blocker.historyPageSize)}
          />
        ) : null}
      </SettingsSection>

      {view ? (
        <View style={local.stack}>
          <SettingsSection title={en.blocker.stats.allTime}>
            <ListGroup>
              <ListValueRow label={en.blocker.stats.total} icon="shield-check-outline" value={formatDuration(view.stats.totalSec)} />
              <ListValueRow label={en.blocker.stats.completed} icon="check-circle-outline" value={String(view.stats.completedCount)} separated />
              <ListValueRow label={en.blocker.stats.endedEarly} icon="stop-circle-outline" value={String(view.stats.endedEarlyCount)} separated />
              <ListValueRow label={en.blocker.stats.average} icon="timer-outline" value={formatDuration(view.stats.averageCompletedSec)} separated />
              <ListValueRow label={en.blocker.stats.longest} icon="trophy-outline" value={formatDuration(view.stats.longestCompletedSec)} separated />
              <ListValueRow label={en.blocker.stats.streak} icon="fire" value={en.blocker.stats.streakValue(view.stats.streakDays)} separated />
            </ListGroup>
          </SettingsSection>
          <Text style={styles.note}>{en.blocker.stats.metricsNote}</Text>
          <ListGroup>
            <ListValueRow label={en.blocker.stats.focusDeclared} icon="timer-sand" value={formatDuration(view.focusTodaySec)} />
          </ListGroup>
        </View>
      ) : (
        <Text style={styles.muted}>…</Text>
      )}
    </ScrollView>
  );
}

const local = StyleSheet.create({
  stack: { gap: space.lg },
});
