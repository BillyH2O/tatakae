import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { PRODUCT } from '../../../config/product';
import { maskFromWeekdays, weekdaysFromMask } from '../../../domain/habits';
import { DEFAULT_SELECTION_ID } from '../../../domain/blocker/rules';
import { findScheduleConflict } from '../../../domain/blocker/schedule';
import { toLocalDate } from '../../../domain/time/localDate';
import type { IsoWeekday } from '../../../domain/types';
import { useDb } from '../../../hooks/useDb';
import { useSingleFlight } from '../../../hooks/useSingleFlight';
import { en } from '../../../i18n/en';
import { getSchedule, removeSchedule, saveSchedule } from '../../../services/blockerService';
import { systemClock } from '../../../services/clock';
import { newId } from '../../../services/ids';
import { ConfirmDialog } from '../../../ui/blocker/ConfirmDialog';
import { describeSchedule } from '../../../ui/blocker/familyText';
import { useBlockerOverview } from '../../../ui/blocker/useBlockerOverview';
import { Button } from '../../../ui/components/Button';
import { FeatureScreenHeader } from '../../../ui/components/FeatureScreenHeader';
import { ListGroup, ListToggleRow } from '../../../ui/components/ListRow';
import { SettingsSection } from '../../../ui/components/SettingsSection';
import { TimeField } from '../../../ui/components/TimeField';
import { WeekdayPicker } from '../../../ui/components/WeekdayPicker';
import { useSettingsScreenStyles } from '../../../ui/settings/useSettingsScreenStyles';
import { useTheme } from '../../../ui/theme/ThemeProvider';
import { AppTextInput } from '../../../ui/components/AppTextInput';

/**
 * Create (`/settings/blocker/schedule?family=<seal>`) or edit (`?id=`) a recurring block. A
 * schedule only sets a period: the apps it seals are its seal's, chosen on the seal's screen.
 */
export default function BlockerScheduleScreen() {
  const { id, family } = useLocalSearchParams<{
    id?: string;
    family?: string;
  }>();
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const { colors: theme } = useTheme();
  const [busy, run] = useSingleFlight();
  const [loaded, setLoaded] = useState(!id);
  const [name, setName] = useState('');
  const [days, setDays] = useState<IsoWeekday[]>([1, 2, 3, 4, 5]);
  const [start, setStart] = useState(9 * 60);
  const [end, setEnd] = useState(12 * 60);
  const [enabled, setEnabled] = useState(true);
  const [familyId, setFamilyId] = useState<string>(family || DEFAULT_SELECTION_ID);
  const seal = useBlockerOverview().data?.families.find((item) => item.id === familyId) ?? null;
  // Shown live: the seal already blocks part of this period with another schedule.
  const conflict = findScheduleConflict(
    { id: id ?? null, selectionId: familyId, weekdaysMask: maskFromWeekdays(days), startMinute: start, endMinute: end },
    seal?.schedules ?? [],
    toLocalDate(systemClock.now()),
  );
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    void getSchedule(db, id).then((schedule) => {
      if (!mounted || !schedule) return;
      setName(schedule.name);
      setDays(weekdaysFromMask(schedule.weekdaysMask));
      setStart(schedule.startMinute);
      setEnd(schedule.endMinute);
      setEnabled(schedule.enabled);
      setFamilyId(schedule.selectionId);
      setLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, [db, id]);


  if (!loaded) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.schedules.editTitle} showBack />
        <Text style={styles.muted}>…</Text>
      </ScrollView>
    );
  }

  const save = () =>
    run(async () => {
      setError(null);
      const result = await saveSchedule(db, systemClock, newId, {
        id: id ?? null,
        name,
        weekdaysMask: maskFromWeekdays(days),
        startMinute: start,
        endMinute: end,
        selectionId: familyId,
        enabled,
      });
      if (!result.ok) {
        setError(
          result.error === 'overlap'
            ? en.blocker.schedules.conflict(result.conflict.name, describeSchedule(result.conflict))
            : en.blocker.schedules.errors[result.error],
        );
        return;
      }
      if (router.canGoBack()) router.back();
    });

  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <FeatureScreenHeader
        title={id ? en.blocker.schedules.editTitle : en.blocker.schedules.newTitle}
        subtitle={seal?.name}
        showBack
      />

      <SettingsSection title={en.blocker.schedules.name}>
        <AppTextInput
          value={name}
          onChangeText={setName}
          placeholder={en.blocker.schedules.namePlaceholder}
          placeholderTextColor={theme.textFaint}
          style={styles.input}
          maxLength={PRODUCT.blocker.maxScheduleNameLength}
          accessibilityLabel={en.blocker.schedules.name}
        />
      </SettingsSection>

      <SettingsSection title={en.blocker.schedules.days}>
        <WeekdayPicker value={days} onChange={setDays} />
      </SettingsSection>

      <SettingsSection title={en.blocker.schedules.start}>
        <TimeField
          value={start}
          onChange={(minute) => minute !== null && setStart(minute)}
          label={en.blocker.schedules.start}
          minuteInterval={5}
        />
      </SettingsSection>
      <SettingsSection title={en.blocker.schedules.end}>
        <TimeField
          value={end}
          onChange={(minute) => minute !== null && setEnd(minute)}
          label={en.blocker.schedules.end}
          minuteInterval={5}
        />
      </SettingsSection>

      <ListGroup>
        <ListToggleRow icon="calendar-check" label={en.blocker.schedules.enabled} value={enabled} onValueChange={setEnabled} />
      </ListGroup>

      {conflict ? (
        <Text style={styles.error}>{en.blocker.schedules.conflict(conflict.name, describeSchedule(conflict))}</Text>
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : null}
      <Button
        label={en.blocker.schedules.save}
        large
        loading={busy}
        disabled={busy || conflict !== null}
        onPress={() => void save()}
      />
      {id ? (
        <Button label={en.blocker.schedules.delete} variant="danger" disabled={busy} onPress={() => setDeleteOpen(true)} />
      ) : null}

      <ConfirmDialog
        visible={deleteOpen}
        icon="delete-outline"
        title={en.blocker.schedules.deleteTitle}
        body={en.blocker.schedules.deleteBody}
        keepLabel={en.common.cancel}
        confirmLabel={en.blocker.schedules.delete}
        busy={busy}
        onKeep={() => setDeleteOpen(false)}
        onConfirm={() =>
          void run(async () => {
            if (id) await removeSchedule(db, systemClock, id);
            setDeleteOpen(false);
            if (router.canGoBack()) router.back();
          })
        }
      />
    </ScrollView>
  );
}
