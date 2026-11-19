import { type Href, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../config/product';
import { selectionSize } from '../../../domain/blocker/rules';
import type { BlockerSelection } from '../../../domain/blocker/types';
import type { SqlDb } from '../../../db/SqlDb';
import { useDb } from '../../../hooks/useDb';
import { useQuery } from '../../../hooks/useQuery';
import { useSingleFlight } from '../../../hooks/useSingleFlight';
import { en, formatDuration } from '../../../i18n/en';
import {
  getSelection,
  listInstalledApps,
  loadLimitUsage,
  removeLimit,
  saveLimit,
  updateBlockerConfig,
} from '../../../services/blockerService';
import { systemClock } from '../../../services/clock';
import { newId } from '../../../services/ids';
import { useBlockerOverview } from '../../../ui/blocker/useBlockerOverview';
import { Button } from '../../../ui/components/Button';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { ListGroup, ListRow } from '../../../ui/components/ListRow';
import { ProgressBar } from '../../../ui/components/ProgressBar';
import { SettingsSection } from '../../../ui/components/SettingsSection';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { useTheme } from '../../../ui/theme/ThemeProvider';
import { space } from '../../../ui/theme/tokens';
import { NumberStepper } from '../../../ui/components/NumberStepper';
import { TimeField } from '../../../ui/components/TimeField';

/** Per-app daily allowances. Usage numbers are shown only when the system provides them. */
export default function BlockerLimitsScreen() {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const { colors: theme } = useTheme();
  const overview = useBlockerOverview().data;
  const usageFetcher = useCallback((conn: SqlDb) => loadLimitUsage(conn, systemClock), []);
  const usage = useQuery(['blocker'], usageFetcher).data;
  const [labels, setLabels] = useState<Map<string, string>>(new Map());
  const [busy, run] = useSingleFlight();
  const [draftSelectionId, setDraftSelectionId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [error, setError] = useState<string | null>(null);

  const draftFetcher = useCallback(
    (conn: SqlDb) => (draftSelectionId ? getSelection(conn, draftSelectionId) : Promise.resolve(null)),
    [draftSelectionId],
  );
  const draft = useQuery(['blocker'], draftFetcher).data ?? null;

  useEffect(() => {
    let mounted = true;
    void listInstalledApps().then((apps) => {
      if (mounted) setLabels(new Map(apps.map((app) => [app.packageName, app.label])));
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (!overview || !usage) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.limits.title} showBack />
        <Text style={styles.muted}>…</Text>
      </ScrollView>
    );
  }
  if (!overview.capabilities.supportsUsageLimits) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.limits.title} showBack />
        <Text style={styles.warning}>{en.blocker.limits.unsupported}</Text>
      </ScrollView>
    );
  }

  const nameOf = (selection: BlockerSelection | null) => {
    if (!selection) return '—';
    if (selection.packages.length > 0) return selection.packages.map((pkg) => labels.get(pkg) ?? pkg).join(', ');
    return en.blocker.limits.iosLabel(selection.appCount, selection.categoryCount);
  };
  const resetMinute = overview.config.limitResetMinute;
  const editing = editingId ? usage.find((entry) => entry.limit.id === editingId) ?? null : null;
  const selectionForForm = editing ? editing.limit.selectionId : draftSelectionId;
  const formSelection = editing ? editing.selection : draft;

  const submit = () =>
    run(async () => {
      setError(null);
      if (!selectionForForm) return;
      const result = await saveLimit(db, systemClock, newId, {
        id: editing?.limit.id ?? null,
        selectionId: selectionForForm,
        limitMin: minutes,
        enabled: true,
      });
      if (!result.ok) {
        setError(
          result.error === 'invalid'
            ? en.blocker.limits.invalid(PRODUCT.blocker.minLimitMin, PRODUCT.blocker.maxLimitMin)
            : result.error === 'maxReached'
              ? en.blocker.limits.maxReached(PRODUCT.blocker.maxLimits)
              : en.blocker.start.errors.noSelection,
        );
        return;
      }
      setDraftSelectionId(null);
      setEditingId(null);
    });

  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <FeatureScreenHeader title={en.blocker.limits.title} showBack />
      <Text style={styles.muted}>{en.blocker.limits.intro}</Text>
      {!overview.capabilities.canReadUsage ? <Text style={styles.note}>{en.blocker.limits.iosNoUsage}</Text> : null}
      {overview.capabilities.canReadUsage && overview.authorization.missing.includes('usageAccess') ? (
        <Text style={styles.noteWarn}>{en.blocker.limits.noUsage}</Text>
      ) : null}

      <SettingsSection title={en.blocker.limits.reset}>
        <TimeField
          value={resetMinute}
          onChange={(minute) => {
            if (minute !== null && minute !== resetMinute) {
              void run(async () => void (await updateBlockerConfig(db, systemClock, { limitResetMinute: minute })));
            }
          }}
          label={en.blocker.limits.reset}
          minuteInterval={5}
        />
      </SettingsSection>

      {usage.length === 0 ? <Text style={styles.muted}>{en.blocker.limits.empty}</Text> : null}
      {usage.map((entry) => (
        <View key={entry.limit.id} style={local.card}>
          <ListGroup>
            <ListRow
              label={nameOf(entry.selection)}
              icon="timer-lock-outline"
              value={en.blocker.durationLabel(entry.limit.limitMin)}
              onPress={() => {
                setDraftSelectionId(null);
                setEditingId(entry.limit.id);
                setMinutes(entry.limit.limitMin);
              }}
            />
          </ListGroup>
          {entry.progress ? (
            <>
              <ProgressBar
                progress={entry.progress.ratio}
                color={entry.progress.state === 'ok' ? undefined : entry.progress.state === 'warning' ? theme.warning : theme.danger}
              />
              <Text style={styles.note}>
                {en.blocker.limits.used(formatDuration(entry.progress.usedSec), formatDuration(entry.progress.limitSec))} ·{' '}
                {en.blocker.limits.remaining(formatDuration(entry.progress.remainingSec))}
              </Text>
              {entry.progress.state === 'warning' ? <Text style={styles.noteWarn}>{en.blocker.limits.warning}</Text> : null}
            </>
          ) : null}
          {entry.enforced ? <Text style={styles.error}>{en.blocker.limits.reached}</Text> : null}
        </View>
      ))}

      {selectionForForm ? (
        <SettingsSection title={editing ? nameOf(editing.selection) : en.blocker.limits.add}>
          <ListGroup>
            <ListRow
              label={en.blocker.limits.chooseApp}
              icon="apps"
              value={formSelection ? nameOf(formSelection) : en.blocker.general.appsValue(selectionSize(formSelection))}
              onPress={() => router.push(`/settings/blocker/apps?selection=${selectionForForm}&single=1` as Href)}
            />
          </ListGroup>
          <Text style={styles.label}>{en.blocker.limits.minutes}</Text>
          <NumberStepper
            value={minutes}
            onChange={setMinutes}
            min={PRODUCT.blocker.minLimitMin}
            max={PRODUCT.blocker.maxLimitMin}
            step={PRODUCT.blocker.limitStepMin}
            label={en.blocker.limits.minutes}
            format={en.blocker.durationLabel}
            presets={PRODUCT.blocker.limitPresetsMin}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={en.blocker.limits.save} loading={busy} disabled={busy} onPress={() => void submit()} />
          {editing ? (
            <Button
              label={en.blocker.limits.delete}
              variant="danger"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  await removeLimit(db, systemClock, editing.limit.id);
                  setEditingId(null);
                })
              }
            />
          ) : null}
          <Button
            label={en.common.cancel}
            variant="ghost"
            onPress={() => {
              setDraftSelectionId(null);
              setEditingId(null);
              setError(null);
            }}
          />
        </SettingsSection>
      ) : usage.length < PRODUCT.blocker.maxLimits ? (
        <Button
          label={en.blocker.limits.add}
          icon="plus"
          onPress={() => {
            const selectionId = `lim-${newId()}`;
            setEditingId(null);
            setMinutes(60);
            setDraftSelectionId(selectionId);
            router.push(`/settings/blocker/apps?selection=${selectionId}&single=1` as Href);
          }}
        />
      ) : (
        <Text style={styles.note}>{en.blocker.limits.maxReached(PRODUCT.blocker.maxLimits)}</Text>
      )}
    </ScrollView>
  );
}

const local = StyleSheet.create({
  card: { gap: space.xs },
});
