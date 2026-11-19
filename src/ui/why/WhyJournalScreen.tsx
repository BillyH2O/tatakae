import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { getJournalDay, getProfile, listJournalDays } from '../../db/repositories';
import type { SqlDb } from '../../db/SqlDb';
import { EMPTY_JOURNAL_DRAFT, isJournalDraftEmpty, JOURNAL_PARTS, journalDraftProgress } from '../../domain/journal';
import { toLocalDate, weekStart } from '../../domain/time/localDate';
import { JOURNAL_FIELDS, type JournalDraft, type LocalDate } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { en, formatDayLong } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { JournalEntryError, saveJournalDay } from '../../services/journalService';
import { DeleteButton } from '../components/DeleteButton';
import { EditSaveDock } from '../components/EditSaveDock';
import { FeatureScreenHeader, HeaderChip } from '../components/FeatureScreenHeader';
import { QuestWeekCalendar, questCalendarWeeks } from '../components/QuestWeekCalendar';
import { EnergyPicker } from '../journal/EnergyPicker';
import { JournalSection } from '../journal/JournalSection';
import { JournalNoNote } from '../journal/JournalNoNote';
import { MoodPicker } from '../journal/MoodPicker';
import { ReflectionField } from '../journal/ReflectionField';
import { ThemeOfDayPicker } from '../journal/ThemeOfDayPicker';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';

const SAVE_DELAY_MS = 500;

type SaveState = 'idle' | 'saving' | 'saved';

const EMPTY_RATIOS: ReadonlyMap<LocalDate, number | null> = new Map();

/**
 * One journal day: week strip, then the day's mood, energy and reflections.
 * An empty day opens in edit mode; a written day opens read-only until Edit.
 */
export function WhyJournalScreen({ title, initialDate }: { title: string; initialDate?: LocalDate }) {
  const db = useDb();
  const router = useRouter();
  const { colors } = useTheme();
  const today = toLocalDate(systemClock.now());
  const span = useMemo(() => {
    const full = questCalendarWeeks(today);
    const current = weekStart(today);
    return {
      from: full.from,
      to: today,
      weeks: full.weeks.filter((week) => week <= current),
    };
  }, [today]);
  const [date, setDate] = useState<LocalDate>(initialDate ?? today);
  const [draft, setDraft] = useState<{
    date: LocalDate;
    value: JournalDraft;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [editing, setEditing] = useState<{
    date: LocalDate;
    on: boolean;
  } | null>(null);
  /** The day as it was when editing began, so Cancel can put it back (edits save as you type). */
  const [before, setBefore] = useState<{ date: LocalDate; value: JournalDraft } | null>(null);
  const pending = useRef<{ date: LocalDate; value: JournalDraft } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);

  const profile = useQuery(['profile'], getProfile);
  const loadDay = useCallback(
    async (database: SqlDb) => {
      const row = await getJournalDay(database, date);
      const value: JournalDraft = row
        ? {
            mood: row.mood,
            energy: row.energy,
            mainTheme: row.mainTheme,
            ideas: row.ideas,
            wentWell: row.wentWell,
            wentBadly: row.wentBadly,
            toImprove: row.toImprove,
          }
        : EMPTY_JOURNAL_DRAFT;
      return { localDate: date, value };
    },
    [date],
  );
  const entry = useQuery(['journal'], loadDay);
  const loadSpan = useCallback(
    async (database: SqlDb) => {
      const map = new Map<LocalDate, number | null>();
      for (const entry of await listJournalDays(database, span.from, span.to)) {
        map.set(entry.localDate, journalDraftProgress(entry) / JOURNAL_PARTS);
      }
      return map;
    },
    [span.from, span.to],
  );
  const ratios = useQuery(['journal'], loadSpan).data ?? EMPTY_RATIOS;

  const ready = entry.data?.localDate === date;
  const loaded = ready && entry.data ? entry.data.value : EMPTY_JOURNAL_DRAFT;
  const day = draft?.date === date ? draft.value : loaded;
  const done = journalDraftProgress(day);
  const isEditing = editing?.date === date ? editing.on : isJournalDraftEmpty(loaded);

  const persist = useCallback(
    (snap: { date: LocalDate; value: JournalDraft }) => {
      setSaveState('saving');
      saveJournalDay(db, systemClock, snap.date, snap.value)
        .then(() => {
          if (alive.current && !pending.current) setSaveState('saved');
        })
        .catch((caught: unknown) => {
          if (!alive.current) return;
          setSaveState('idle');
          const tooLong = caught instanceof JournalEntryError && caught.reason === 'tooLong';
          setError(tooLong ? en.journal.tooLong(PRODUCT.journal.maxFieldLength) : en.journal.saveFailed);
        });
    },
    [db],
  );

  const flushNow = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const snap = pending.current;
    pending.current = null;
    if (snap) persist(snap);
  }, [persist]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      flushNow();
    };
  }, [flushNow]);

  const queue = (snap: { date: LocalDate; value: JournalDraft }, immediate = false) => {
    pending.current = snap;
    if (timer.current) clearTimeout(timer.current);
    if (immediate) {
      flushNow();
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      const next = pending.current;
      pending.current = null;
      if (next) persist(next);
    }, SAVE_DELAY_MS);
  };

  const edit = (patch: Partial<JournalDraft>, immediate = false) => {
    if (before?.date !== date) setBefore({ date, value: day });
    const snap = { date, value: { ...day, ...patch } };
    setDraft(snap);
    setError(null);
    // Pin edit mode: once saved, the day is no longer empty and would otherwise flip to read-only.
    if (editing?.date !== date || !editing.on) setEditing({ date, on: true });
    queue(snap, immediate);
  };

  const go = (next: LocalDate) => {
    if (next > today) return;
    flushNow();
    setDraft(null);
    setDate(next);
    setError(null);
    setSaveState('idle');
    setEditing(null);
    setBefore(null);
  };

  const startEdit = () => {
    setBefore({ date, value: day });
    setEditing({ date, on: true });
  };

  const validate = () => {
    flushNow();
    setBefore(null);
    setEditing({ date, on: false });
  };

  /** Puts the day back as it was before editing. A day that was empty is left, like any cancelled creation. */
  const cancel = () => {
    const original = before?.date === date ? before.value : loaded;
    setBefore(null);
    setError(null);
    if (original !== day) {
      const snap = { date, value: original };
      setDraft(snap);
      queue(snap, true);
    }
    if (isJournalDraftEmpty(original)) {
      router.back();
      return;
    }
    setEditing({ date, on: false });
  };

  const remove = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    saveJournalDay(db, systemClock, date, EMPTY_JOURNAL_DRAFT).then(
      () => router.back(),
      () => setError(en.journal.saveFailed),
    );
  };

  if (profile.loading) {
    return (
      <View style={styles.center}>
        <Text style={[styles.muted, { color: colors.textMuted }]}>…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <FeatureScreenHeader
          title={title}
          showBack
          trailing={
            !ready ? null : isEditing ? (
              <HeaderChip
                icon="close"
                label={en.common.cancel}
                accessibilityLabel={en.common.cancel}
                effect="cancel"
                onPress={cancel}
              />
            ) : (
              <HeaderChip
                icon="pencil"
                label={en.journal.edit}
                accessibilityLabel={en.journal.editA11y}
                onPress={startEdit}
              />
            )
          }
        />
        {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

        <QuestWeekCalendar
          weeks={span.weeks}
          today={today}
          selected={date}
          ratios={ratios}
          latest={today}
          onSelect={go}
          weekA11y={en.journal.weekA11y}
          dayA11y={en.journal.dayA11y}
          tone="palette"
        />

        <View style={styles.dayRow}>
          <View style={styles.dayCopy}>
            {date === today ? (
              <Text style={[styles.today, { color: colors.secondary }]}>{en.journal.today}</Text>
            ) : null}
            <Text style={[styles.day, { color: colors.text }]}>{formatDayLong(date)}</Text>
          </View>
          <View style={styles.status}>
            {saveState !== 'idle' ? (
              <View style={styles.saveState}>
                <MaterialCommunityIcons
                  name={saveState === 'saving' ? 'cloud-sync-outline' : 'cloud-check-outline'}
                  size={14}
                  color={colors.textMuted}
                />
                <Text style={[styles.saveLabel, { color: colors.textMuted }]}>
                  {saveState === 'saving' ? en.journal.saving : en.journal.saved}
                </Text>
              </View>
            ) : null}
            <View style={styles.dots} accessible accessibilityLabel={en.journal.progressA11y(done, JOURNAL_PARTS)}>
              {Array.from({ length: JOURNAL_PARTS }, (_, index) => (
                <View
                  key={index}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: index < done ? colors.secondary : withAlpha(colors.textFaint, 0.35),
                    },
                  ]}
                />
              ))}
            </View>
          </View>
        </View>

        {ready ? (
          <View style={styles.sections}>
            <JournalSection icon="mood" title={en.journal.moodTitle}>
              {isEditing || day.mood ? (
                <MoodPicker value={day.mood} onChange={(mood) => edit({ mood }, true)} readOnly={!isEditing} />
              ) : (
                <JournalNoNote />
              )}
            </JournalSection>
            <EnergyPicker value={day.energy} onChange={(energy) => edit({ energy }, true)} readOnly={!isEditing} />
            <ThemeOfDayPicker
              value={day.mainTheme}
              onChange={(mainTheme) => edit({ mainTheme }, true)}
              readOnly={!isEditing}
            />
            {JOURNAL_FIELDS.map((field) => (
              <ReflectionField
                key={field}
                field={field}
                title={en.journal.fields[field].title}
                placeholder={en.journal.fields[field].placeholder}
                value={day[field]}
                maxLength={PRODUCT.journal.maxFieldLength}
                readOnly={!isEditing}
                onChangeText={(value) => edit({ [field]: value })}
                onBlur={flushNow}
              />
            ))}
            {isEditing && !isJournalDraftEmpty(before?.date === date ? before.value : loaded) ? (
              <DeleteButton
                label={en.journal.deleteEntry}
                body={en.journal.deleteEntryBody(formatDayLong(date))}
                onConfirm={remove}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      {ready && isEditing ? (
        <EditSaveDock label={en.journal.done} onSave={validate} disabled={isJournalDraftEmpty(day)} />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  page: {
    paddingHorizontal: space.md,
    paddingTop: space.xs,
    paddingBottom: space.xl,
    gap: space.lg,
  },
  muted: { ...type.body },
  error: { ...type.caption },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  dayCopy: { flex: 1, gap: 2 },
  today: {
    ...type.caption,
    fontFamily: rpgFont.hud,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  day: {
    ...type.body,
    fontFamily: rpgFont.display,
    fontSize: 18,
    lineHeight: 22,
  },
  status: { alignItems: 'flex-end', gap: space.xs },
  saveState: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  saveLabel: { ...type.caption },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 14, height: 4, borderRadius: 2 },
  sections: { gap: space.md },
});
