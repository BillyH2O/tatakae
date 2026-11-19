import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useDb } from '../../../hooks/useDb';
import { useSingleFlight } from '../../../hooks/useSingleFlight';
import { en } from '../../../i18n/en';
import { type BlockerConfigPatch, resetBlockerStats, updateBlockerConfig } from '../../../services/blockerService';
import { systemClock } from '../../../services/clock';
import { CommandHeading, CommandRow, CommandToggle } from '../../../ui/blocker/CommandRow';
import { ConfirmDialog } from '../../../ui/blocker/ConfirmDialog';
import { useBlockerOverview } from '../../../ui/blocker/useBlockerOverview';
import { Button } from '../../../ui/components/Button';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { space } from '../../../ui/theme/tokens';

/** Everything behind the App Blocker gear: what to block, when, alerts, and the record. */
export default function BlockerOptionsScreen() {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const overview = useBlockerOverview().data;
  const [, run] = useSingleFlight();
  const [resetOpen, setResetOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const push = (href: string) => () => router.push(href as Href);

  if (!overview) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.hub.settings} showBack />
        <Text style={styles.muted}>…</Text>
      </ScrollView>
    );
  }

  const { config, capabilities, authorization } = overview;
  const update = (patch: BlockerConfigPatch) => void run(async () => void (await updateBlockerConfig(db, systemClock, patch)));

  return (
    <ScrollView contentContainerStyle={styles.featurePage}>
      <FeatureScreenHeader title={en.blocker.hub.settings} showBack />

      <View>
        {capabilities.supportsSchedules ? (
          <CommandRow
            label={en.blocker.scheduling.manage}
            value={en.blocker.scheduling.count(overview.schedules.length)}
            onPress={push('/settings/blocker/schedules')}
          />
        ) : null}
        {capabilities.supportsUsageLimits ? (
          <CommandRow
            label={en.blocker.scheduling.limits}
            value={en.blocker.scheduling.count(overview.limits.length)}
            onPress={push('/settings/blocker/limits')}
          />
        ) : null}
        <CommandRow label={en.blocker.data.stats} onPress={push('/stats?mode=blocker')} />
        <CommandRow label={en.blocker.data.history} onPress={push('/settings/blocker/stats')} />
      </View>

      <View>
        <CommandHeading>{en.blocker.hub.rules}</CommandHeading>
        <CommandToggle label={en.blocker.general.enable} value={config.enabled} onValueChange={(enabled) => update({ enabled })} />
        {config.duringPomodoro ? (
          <CommandToggle
            label={en.blocker.general.duringBreaks}
            value={config.duringBreaks}
            onValueChange={(duringBreaks) => update({ duringBreaks })}
          />
        ) : null}
        {capabilities.supportsSchedules ? (
          <CommandToggle
            label={en.blocker.scheduling.enable}
            value={config.schedulesEnabled}
            onValueChange={(schedulesEnabled) => update({ schedulesEnabled })}
          />
        ) : null}
        <Text style={[styles.note, local.note]}>{en.blocker.general.pomodoroNote}</Text>
      </View>

      <View>
        <CommandHeading>{en.blocker.sections.notifications}</CommandHeading>
        <CommandToggle
          label={en.blocker.notifications.sessionStart}
          value={config.notifications.sessionStart}
          onValueChange={(sessionStart) => update({ notifications: { sessionStart } })}
        />
        <CommandToggle
          label={en.blocker.notifications.sessionEnd}
          value={config.notifications.sessionEnd}
          onValueChange={(sessionEnd) => update({ notifications: { sessionEnd } })}
        />
        <CommandToggle
          label={en.blocker.notifications.limitWarnings}
          value={config.notifications.limitWarnings}
          onValueChange={(limitWarnings) => update({ notifications: { limitWarnings } })}
        />
        <CommandToggle
          label={en.blocker.notifications.upcoming}
          value={config.notifications.upcomingSchedule}
          onValueChange={(upcomingSchedule) => update({ notifications: { upcomingSchedule } })}
        />
        {authorization.degraded.includes('notifications') ? (
          <Text style={[styles.noteWarn, local.note]}>{en.blocker.notifications.permissionNote}</Text>
        ) : null}
      </View>

      <Text style={styles.note}>
        {capabilities.platform === 'ios' ? en.blocker.permissions.iosNote : en.blocker.permissions.androidNote}
      </Text>

      <View style={local.footer}>
        {notice ? <Text style={styles.saved}>{notice}</Text> : null}
        <Button label={en.blocker.onboarding.showAgain} variant="ghost" onPress={() => router.push('/settings/blocker?intro=1' as Href)} />
        <Button label={en.blocker.data.reset} variant="ghost" onPress={() => setResetOpen(true)} />
      </View>

      <ConfirmDialog
        visible={resetOpen}
        icon="delete-sweep-outline"
        title={en.blocker.data.resetTitle}
        body={en.blocker.data.resetBody}
        keepLabel={en.common.cancel}
        confirmLabel={en.blocker.data.resetConfirm}
        busy={false}
        onKeep={() => setResetOpen(false)}
        onConfirm={() =>
          void run(async () => {
            const removed = await resetBlockerStats(db);
            setResetOpen(false);
            setNotice(en.blocker.data.resetDone(removed));
          })
        }
      />
    </ScrollView>
  );
}

const local = StyleSheet.create({
  note: { marginTop: space.sm },
  footer: { gap: space.xs, alignItems: 'flex-start' },
});
