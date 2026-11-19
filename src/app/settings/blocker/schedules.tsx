import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import { weekdaysFromMask } from '../../../domain/habits';
import { crossesMidnight, formatMinuteOfDay, schedulesOverlap } from '../../../domain/blocker/schedule';
import type { BlockerSchedule } from '../../../domain/blocker/types';
import { toLocalDate } from '../../../domain/time/localDate';
import { useDb } from '../../../hooks/useDb';
import { useSingleFlight } from '../../../hooks/useSingleFlight';
import { en, formatTimeOfDay } from '../../../i18n/en';
import { setScheduleEnabled, skipCurrentOccurrence } from '../../../services/blockerService';
import { systemClock } from '../../../services/clock';
import { ConfirmDialog } from '../../../ui/blocker/ConfirmDialog';
import { useBlockerOverview } from '../../../ui/blocker/useBlockerOverview';
import { Button } from '../../../ui/components/Button';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { ListGroup, ListRow, ListToggleRow } from '../../../ui/components/ListRow';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { space } from '../../../ui/theme/tokens';

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function describeDays(mask: number): string {
  return weekdaysFromMask(mask)
    .map((day) => SHORT_DAYS[day - 1] ?? '')
    .join(' ');
}

export default function BlockerSchedulesScreen() {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const overview = useBlockerOverview().data;
  const [busy, run] = useSingleFlight();
  const [skipTarget, setSkipTarget] = useState<BlockerSchedule | null>(null);

  if (!overview) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.schedules.title} showBack />
        <Text style={styles.muted}>…</Text>
      </ScrollView>
    );
  }

  const today = toLocalDate(systemClock.now());
  const { schedules } = overview;
  const enforced = new Set(overview.native?.enforcedRuleIds ?? []);
  const overlapping = new Set<string>();
  schedules.forEach((a, i) =>
    schedules.slice(i + 1).forEach((b) => {
      if (a.enabled && b.enabled && schedulesOverlap(a, b, today)) {
        overlapping.add(a.id);
        overlapping.add(b.id);
      }
    }),
  );
  const canAdd = schedules.length < PRODUCT.blocker.maxSchedules;

  return (
    <ScrollView contentContainerStyle={styles.featurePage}>
      <FeatureScreenHeader title={en.blocker.schedules.title} showBack />
      {!overview.config.schedulesEnabled ? <Text style={styles.noteWarn}>{en.blocker.schedules.disabledGlobally}</Text> : null}
      {schedules.length === 0 ? <Text style={styles.muted}>{en.blocker.schedules.empty}</Text> : null}

      {schedules.map((schedule) => {
        const range = en.blocker.schedules.range(
          formatMinuteOfDay(schedule.startMinute),
          formatMinuteOfDay(schedule.endMinute),
          crossesMidnight(schedule),
        );
        const blocking = enforced.has(`schedule:${schedule.id}`);
        const active = overview.activeScheduleIds.includes(schedule.id);
        return (
          <View key={schedule.id} style={local.card}>
            <ListGroup>
              <ListRow
                label={schedule.name}
                icon="calendar-clock"
                value={`${describeDays(schedule.weekdaysMask)} · ${range}`}
                onPress={() => router.push(`/settings/blocker/schedule?id=${schedule.id}` as Href)}
              />
              <ListToggleRow
                label={en.blocker.schedules.enabled}
                value={schedule.enabled}
                separated
                onValueChange={(enabled) =>
                  void run(async () => await setScheduleEnabled(db, systemClock, schedule.id, enabled))
                }
              />
            </ListGroup>
            {blocking ? <Text style={styles.success}>{en.blocker.schedules.activeNow}</Text> : null}
            {schedule.skipUntil !== null && schedule.skipUntil > systemClock.now() ? (
              <Text style={styles.note}>{en.blocker.schedules.skipped(formatTimeOfDay(schedule.skipUntil))}</Text>
            ) : null}
            {overlapping.has(schedule.id) ? <Text style={styles.note}>{en.blocker.schedules.overlap}</Text> : null}
            {active && schedule.skipUntil === null ? (
              <Button label={en.blocker.schedules.skip} variant="ghost" icon="pause-circle-outline" onPress={() => setSkipTarget(schedule)} />
            ) : null}
          </View>
        );
      })}

      {canAdd ? (
        <Button
          label={en.blocker.schedules.add}
          icon="plus"
          onPress={() => router.push('/settings/blocker/schedule' as Href)}
        />
      ) : (
        <Text style={styles.note}>{en.blocker.schedules.maxReached(PRODUCT.blocker.maxSchedules)}</Text>
      )}

      <ConfirmDialog
        visible={skipTarget !== null}
        icon="pause-circle-outline"
        title={en.blocker.schedules.skipTitle}
        body={en.blocker.schedules.skipBody}
        keepLabel={en.blocker.session.keep}
        confirmLabel={en.blocker.schedules.skip}
        busy={busy}
        onKeep={() => setSkipTarget(null)}
        onConfirm={() =>
          void run(async () => {
            if (skipTarget) await skipCurrentOccurrence(db, systemClock, skipTarget.id);
            setSkipTarget(null);
          })
        }
      />
    </ScrollView>
  );
}

const local = StyleSheet.create({
  card: { gap: space.xs },
});
