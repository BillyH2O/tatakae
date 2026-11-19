import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { BlockerPermission } from '../../../domain/blocker/types';
import { useDb } from '../../../hooks/useDb';
import { useSingleFlight } from '../../../hooks/useSingleFlight';
import { en } from '../../../i18n/en';
import {
  type BlockerFamilyView,
  type BlockerOverview,
  endManualBlock,
  finishOnboarding,
  requestBlockerPermission,
  skipFamilyOccurrences,
  type StartBlockError,
  startManualBlock,
  updateBlockerConfig,
} from '../../../services/blockerService';
import { systemClock } from '../../../services/clock';
import { newId } from '../../../services/ids';
import { BlockerOnboarding } from '../../../ui/blocker/BlockerOnboarding';
import { unavailableReason } from '../../../ui/blocker/blockerText';
import { CommandHeading } from '../../../ui/blocker/CommandRow';
import { ConfirmDialog } from '../../../ui/blocker/ConfirmDialog';
import { FamilyCard, NewFamilyRow, type SealAction, sealActionOf } from '../../../ui/blocker/FamilyCard';
import { SealStage } from '../../../ui/blocker/SealPanel';
import { useBlockerOverview } from '../../../ui/blocker/useBlockerOverview';
import { Button } from '../../../ui/components/Button';
import { FeatureScreenHeader, HeaderChip } from '../../../ui/components/FeatureScreenHeader';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { space } from '../../../ui/theme/tokens';

const PLATFORM_PERMISSIONS: Record<'ios' | 'android' | 'web', readonly BlockerPermission[]> = {
  ios: ['screenTime'],
  android: ['usageAccess', 'overlay', 'exactAlarm'],
  web: [],
};

/**
 * Every block family at a glance (Opal's rules, AppBlock's schedules): what each one seals, when,
 * and a one-tap "seal now". A family opens on its own screen; general settings sit behind the gear.
 */
export default function AppBlockerScreen() {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const { intro } = useLocalSearchParams<{ intro?: string }>();
  const overview = useBlockerOverview().data;
  const [busy, run] = useSingleFlight();
  const [showIntro, setShowIntro] = useState(intro === '1');
  const [error, setError] = useState<StartBlockError | null>(null);
  const [stopId, setStopId] = useState<string | null>(null);
  const [releaseId, setReleaseId] = useState<string | null>(null);
  const push = (href: string) => () => router.push(href as Href);

  if (!overview) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.title} showBack />
        <Text style={styles.muted}>…</Text>
      </ScrollView>
    );
  }

  const { config, capabilities, authorization } = overview;

  if (showIntro || (capabilities.available && !config.onboardingDone)) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.title} showBack />
        <BlockerOnboarding
          busy={busy}
          onSetup={() =>
            void run(async () => {
              await finishOnboarding(db, systemClock, true);
              setShowIntro(false);
              router.push('/settings/blocker/family/default' as Href);
            })
          }
          onLater={() =>
            void run(async () => {
              await finishOnboarding(db, systemClock, config.enabled);
              setShowIntro(false);
              if (router.canGoBack()) router.back();
            })
          }
        />
      </ScrollView>
    );
  }

  const permissions = PLATFORM_PERMISSIONS[capabilities.platform];
  const firstMissing = permissions.find((permission) => authorization.missing.includes(permission)) ?? null;
  const ready = capabilities.available && config.enabled && firstMissing === null;
  const activity = activityLines(overview);
  const gear = (
    <HeaderChip icon="cog-outline" accessibilityLabel={en.blocker.hub.settings} onPress={push('/settings/blocker/options')} />
  );

  // The padlock of each card toggles its seal: sealed until opened again, no countdown.
  const toggle = (family: BlockerFamilyView, action: SealAction) => {
    if (action === 'stop') {
      setStopId(family.manual?.id ?? null);
      return;
    }
    if (action === 'release') {
      setReleaseId(family.id);
      return;
    }
    void run(async () => {
      setError(null);
      if (action === 'open' && family.manual) {
        await endManualBlock(db, systemClock, newId, family.manual.id);
        return;
      }
      const result = await startManualBlock(db, systemClock, newId, { kind: 'untilOpened' }, family.id);
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.featurePage}>
      <FeatureScreenHeader title={en.blocker.title} showBack trailing={capabilities.available ? gear : undefined} />

      {!ready ? (
        <SealStage
          line={!capabilities.available ? en.blocker.hub.unavailable : !config.enabled ? en.blocker.hub.off : undefined}
          progress={null}
          dimmed
          selection={null}
        >
          {!capabilities.available ? <Text style={[styles.muted, local.center]}>{unavailableReason(capabilities)}</Text> : null}
          {capabilities.available && firstMissing ? (
            <>
              <Text style={[styles.body, local.center]}>{en.blocker.permissions.explain[firstMissing]}</Text>
              <View style={local.action}>
                <Button
                  label={en.blocker.hub.grant}
                  disabled={busy}
                  onPress={() => void run(async () => void (await requestBlockerPermission(db, systemClock, firstMissing)))}
                />
              </View>
            </>
          ) : null}
          {capabilities.available && !firstMissing && !config.enabled ? (
            <View style={local.action}>
              <Button
                label={en.blocker.hub.turnOn}
                disabled={busy}
                onPress={() => void run(async () => void (await updateBlockerConfig(db, systemClock, { enabled: true })))}
              />
            </View>
          ) : null}
        </SealStage>
      ) : null}

      {capabilities.available ? (
        <View style={local.list}>
          <CommandHeading>{en.blocker.families.title}</CommandHeading>
          {overview.families.map((family) => {
            const scheduleActive = family.schedules.some((schedule) => overview.activeScheduleIds.includes(schedule.id));
            const action = sealActionOf(family, scheduleActive);
            return (
              <FamilyCard
                key={family.id}
                family={family}
                action={action}
                canSeal={ready && !overview.manual}
                busy={busy}
                onOpen={push(`/settings/blocker/family/${family.id}`)}
                onAction={() => toggle(family, action)}
              />
            );
          })}
          <NewFamilyRow onPress={push('/settings/blocker/family/new')} />
          {error ? <Text style={[styles.error, local.center]}>{en.blocker.start.errors[error]}</Text> : null}
        </View>
      ) : null}

      {activity.map((line) => (
        <Text key={line} style={[styles.note, local.center]}>
          {line}
        </Text>
      ))}

      <ConfirmDialog
        visible={stopId !== null}
        icon="shield-off-outline"
        title={en.blocker.session.endTitle}
        body={en.blocker.session.endBody}
        keepLabel={en.blocker.session.keep}
        confirmLabel={en.blocker.session.endConfirm}
        busy={busy}
        onKeep={() => setStopId(null)}
        onConfirm={() =>
          void run(async () => {
            if (stopId) await endManualBlock(db, systemClock, newId, stopId);
            setStopId(null);
          })
        }
      />
      <ConfirmDialog
        visible={releaseId !== null}
        icon="pause-circle-outline"
        title={en.blocker.schedules.skipTitle}
        body={en.blocker.schedules.skipBody}
        keepLabel={en.blocker.session.keep}
        confirmLabel={en.blocker.schedules.skip}
        busy={busy}
        onKeep={() => setReleaseId(null)}
        onConfirm={() =>
          void run(async () => {
            if (releaseId) await skipFamilyOccurrences(db, systemClock, releaseId);
            setReleaseId(null);
          })
        }
      />
    </ScrollView>
  );
}

/** Pomodoro and limits are not families of their own: one plain line each when they block. */
function activityLines(overview: BlockerOverview): string[] {
  const lines: string[] = [];
  const pomodoro = overview.pomodoro;
  if (pomodoro && pomodoro.requested && overview.config.duringPomodoro) {
    if (pomodoro.paused) lines.push(en.blocker.session.pomodoroPaused);
    else lines.push(pomodoro.enforced ? en.blocker.session.pomodoroActive : en.blocker.session.pomodoroNotEnforced);
  }
  const enforced = new Set(overview.native?.enforcedRuleIds ?? []);
  if (overview.limits.some((limit) => enforced.has(`limit:${limit.id}`))) lines.push(en.blocker.session.limitActive);
  return lines;
}

const local = StyleSheet.create({
  center: { textAlign: 'center' },
  action: { alignSelf: 'stretch', paddingHorizontal: space.xl },
  list: { gap: space.sm },
});
