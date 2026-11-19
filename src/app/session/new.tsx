import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { listCategories } from '../../db/repositories';
import type { SqlDb } from '../../db/SqlDb';
import { PRODUCT } from '../../config/product';
import { formatMinuteOfDay, parseTimeOfDay } from '../../domain/blocker/schedule';
import { addDays, asLocalDate } from '../../domain/time/localDate';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { useToday } from '../../hooks/useToday';
import { en, formatDayShort, formatDuration, formatTimeOfDay } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { createManualSession } from '../../services/sessionService';
import { Button } from '../../ui/components/Button';
import { HolographicGameButton } from '../../ui/components/HolographicGameButton';
import { CategoryPicker } from '../../ui/components/CategoryPicker';
import { Chip } from '../../ui/components/Chip';
import { SessionFocusModal } from '../../ui/components/SessionFocusModal';
import { NumberStepper } from '../../ui/components/NumberStepper';
import { Panel } from '../../ui/components/Panel';
import { TimeField } from '../../ui/components/TimeField';
import { editErrorText } from '../../ui/sessionErrors';
import { colors, panelAlpha, space, type } from '../../ui/theme/tokens';
import { goBackOr } from '../../ui/navigation/goBackOr';

const RECENT_DAYS = 7;
const MS_PER_MIN = 60_000;
const loadCategories = (db: SqlDb) => listCategories(db);

/** Add a past session by hand. It is marked "Manual entry"; never in the future. */
export default function NewSessionScreen() {
  const db = useDb();
  const router = useRouter();
  const today = useToday();
  const [busy, run] = useSingleFlight();

  const [dayChoice, setDayChoice] = useState<string | null>(null);
  const date = asLocalDate(dayChoice ?? today);
  const [time, setTime] = useState(() => formatTimeOfDay(systemClock.now() - PRODUCT.timer.defaultFocusMin * MS_PER_MIN));
  const [minutes, setMinutes] = useState<number>(PRODUCT.timer.defaultFocusMin);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOverlap, setConfirmOverlap] = useState(false);

  const categories = useQuery(['categories'], loadCategories).data;

  const days = Array.from({ length: RECENT_DAYS }, (_, index) => addDays(today, -index));

  const submit = (allowOverlap: boolean) =>
    run(async () => {
      const result = await createManualSession(db, systemClock, newId, {
        date,
        time,
        durationMin: minutes,
        categoryId,
        // A session is tied to a category only.
        taskId: null,
        habitOccurrenceId: null,
        allowOverlap,
      });
      if (result.ok) {
        goBackOr(router, '/sessions' as Href);
      } else if (result.error === 'overlap') {
        setConfirmOverlap(true);
      } else {
        setError(editErrorText(result.error));
      }
    });

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Panel alpha={panelAlpha.solid} style={styles.panel}>
          <Text style={styles.title} accessibilityRole="header">
            {en.stats.form.newTitle}
          </Text>

          <Text style={styles.label}>{en.stats.form.date}</Text>
          <View style={styles.wrap}>
            {days.map((day, index) => (
              <Chip
                key={day}
                label={index === 0 ? en.stats.form.today : formatDayShort(day)}
                selected={day === date}
                onPress={() => {
                  setDayChoice(day);
                  setError(null);
                }}
              />
            ))}
          </View>

          <Text style={styles.label}>{en.stats.form.startTime}</Text>
          <TimeField
            value={parseTimeOfDay(time)}
            onChange={(minute) => {
              if (minute === null) return;
              setTime(formatMinuteOfDay(minute));
              setError(null);
            }}
            label={en.stats.form.startTime}
          />

          <Text style={styles.label}>{en.stats.form.duration}</Text>
          <NumberStepper
            value={minutes}
            onChange={(next) => {
              setMinutes(next);
              setError(null);
            }}
            min={1}
            max={PRODUCT.stats.manualMaxMin}
            step={PRODUCT.timer.customStepMin}
            label={en.stats.form.duration}
            format={(min) => formatDuration(min * 60)}
            presets={PRODUCT.timer.focusPresetsMin}
          />

          <Text style={styles.label}>{en.stats.form.category}</Text>
          {categories ? <CategoryPicker categories={categories} value={categoryId} onChange={setCategoryId} /> : null}

          {error ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
        </Panel>
        <HolographicGameButton fullWidth tone="active" label={en.stats.form.save} onPress={() => submit(false)} loading={busy} accessibilityLabel={en.stats.form.save} />
        <Button label={en.common.cancel} variant="ghost" onPress={() => goBackOr(router, '/sessions' as Href)} />
      </ScrollView>

      <SessionFocusModal
        visible={confirmOverlap}
        onClose={() => setConfirmOverlap(false)}
        badgeIcon="calendar-alert"
        title={en.stats.form.overlapTitle}
        subtitle={en.stats.form.overlapBody}
        actions={[
          {
            label: en.stats.form.overlapConfirm,
            variant: 'primary',
            onPress: () => {
              setConfirmOverlap(false);
              void submit(true);
            },
          },
          { label: en.common.cancel, variant: 'ghost', onPress: () => setConfirmOverlap(false) },
        ]}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.lg },
  panel: { gap: space.md },
  title: { ...type.title, color: colors.text },
  label: { ...type.label, color: colors.textMuted },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  error: { ...type.label, color: colors.danger },
});
