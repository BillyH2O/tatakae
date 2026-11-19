import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import {
  checkEventQuestDraft,
  type EventQuestDraft,
  parseEventQuests,
  QUEST_METRICS,
  type QuestMetric,
} from '../../domain/questBoard';
import { addDays, daysBetween, localInstant, toLocalDate } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en, formatDayShort } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { eventQuestAdminApi } from '../../services/questBoard/eventQuestApi';
import { EVENT_QUEST_LIMITS, refreshEventQuests } from '../../services/questBoardService';
import { adminRequestErrorText, draftErrorText } from '../../ui/admin/eventQuestAdminText';
import { AppTextInput } from '../../ui/components/AppTextInput';
import { AdminOnly } from '../../ui/admin/AdminOnly';
import { Button } from '../../ui/components/Button';
import { Chip } from '../../ui/components/Chip';
import { DeleteButton } from '../../ui/components/DeleteButton';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { Panel } from '../../ui/components/Panel';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { panelAlpha, space, type } from '../../ui/theme/tokens';
import { goBackOr } from '../../ui/navigation/goBackOr';

const t = en.eventQuestAdmin;
const DAY_CHOICES = 14;

const toInt = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN);

/** Admin only: create or edit one limited-time quest (`?id=` to edit). */
export default function EventQuestFormScreenRoute() {
  return (
    <AdminOnly>
      <EventQuestFormScreen />
    </AdminOnly>
  );
}

function EventQuestFormScreen() {
  const router = useRouter();
  const db = useDb();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const today = toLocalDate(systemClock.now());

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [metric, setMetric] = useState<QuestMetric>('focus_minutes');
  const [target, setTarget] = useState('60');
  const [xp, setXp] = useState('50');
  const [startDay, setStartDay] = useState<LocalDate>(today);
  const [startHour, setStartHour] = useState('18');
  const [duration, setDuration] = useState('3');
  const [loaded, setLoaded] = useState(!id);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();

  // Editing: there is no single-quest endpoint, the admin list holds at most a few hundred.
  useEffect(() => {
    if (!id) return;
    eventQuestAdminApi.list().then(
      (payload) => {
        const quest = parseEventQuests(payload, EVENT_QUEST_LIMITS).find((q) => q.id === id);
        if (!quest) {
          setError(t.errors.server);
          return;
        }
        const day = toLocalDate(quest.startsAt);
        setTitle(quest.title);
        setDescription(quest.description);
        setMetric(quest.metric);
        setTarget(String(quest.target));
        setXp(String(quest.xp));
        setStartDay(day);
        setStartHour(String(new Date(quest.startsAt).getHours()));
        setDuration(String(Math.max(1, daysBetween(day, toLocalDate(quest.endsAt - 1)) + 1)));
        setLoaded(true);
      },
      (err: unknown) => setError(adminRequestErrorText(err)),
    );
  }, [id]);

  const days = useMemo(() => {
    const list = Array.from({ length: DAY_CHOICES }, (_, index) => addDays(today, index));
    return startDay < today ? [startDay, ...list] : list;
  }, [startDay, today]);

  const draft = (): EventQuestDraft | null => {
    const hour = toInt(startHour);
    const length = toInt(duration);
    if (!(hour >= 0 && hour <= 23) || !(length >= 1)) return null;
    return {
      title: title.trim(),
      description: description.trim(),
      metric,
      target: toInt(target),
      xp: toInt(xp),
      startsAt: localInstant(startDay, hour, 0),
      // Same hour `length` days later, whatever the DST change in between.
      endsAt: localInstant(addDays(startDay, length), hour, 0),
    };
  };

  const done = async () => {
    // The admin's own board picks the change up at once.
    await refreshEventQuests(db, systemClock, { force: true });
    goBackOr(router, '/admin/event-quests' as Href);
  };

  const publish = () =>
    run(async () => {
      const next = draft();
      if (!next) {
        setError(t.errors.window);
        return;
      }
      const problem = checkEventQuestDraft(next, EVENT_QUEST_LIMITS);
      if (problem) {
        setError(draftErrorText(problem));
        return;
      }
      try {
        if (id) await eventQuestAdminApi.update(id, next);
        else await eventQuestAdminApi.create(next);
        await done();
      } catch (err) {
        setError(adminRequestErrorText(err));
      }
    });

  const remove = () =>
    run(async () => {
      if (!id) return;
      try {
        await eventQuestAdminApi.remove(id);
        await done();
      } catch (err) {
        setError(adminRequestErrorText(err));
      }
    });

  const inputStyle = [styles.input, { color: colors.text, borderColor: colors.border }];
  const label = [styles.label, { color: colors.textMuted }];

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <FeatureScreenHeader title={id ? t.edit : t.add} subtitle={t.subtitle} showBack />

        {loaded ? (
          <Panel alpha={panelAlpha.solid} style={styles.panel}>
            <Text style={label}>{t.fields.title}</Text>
            <AppTextInput
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                setError(null);
              }}
              style={inputStyle}
              maxLength={PRODUCT.questBoard.maxEventTitleLength}
              placeholderTextColor={colors.textFaint}
              accessibilityLabel={t.fields.title}
            />

            <Text style={label}>{t.fields.description}</Text>
            <AppTextInput
              value={description}
              onChangeText={setDescription}
              style={[inputStyle, styles.multiline]}
              multiline
              maxLength={PRODUCT.questBoard.maxEventDescriptionLength}
              accessibilityLabel={t.fields.description}
            />

            <Text style={label}>{t.fields.metric}</Text>
            <View style={styles.wrap}>
              {QUEST_METRICS.map((value) => (
                <Chip
                  key={value}
                  label={en.questBoard.metrics[value]}
                  selected={metric === value}
                  onPress={() => setMetric(value)}
                />
              ))}
            </View>

            <View style={styles.pair}>
              <View style={styles.half}>
                <Text style={label}>{t.fields.target}</Text>
                <AppTextInput
                  value={target}
                  onChangeText={setTarget}
                  style={inputStyle}
                  keyboardType="number-pad"
                  maxLength={5}
                  accessibilityLabel={t.fields.target}
                />
              </View>
              <View style={styles.half}>
                <Text style={label}>{t.fields.xp}</Text>
                <AppTextInput
                  value={xp}
                  onChangeText={setXp}
                  style={inputStyle}
                  keyboardType="number-pad"
                  maxLength={3}
                  accessibilityLabel={t.fields.xp}
                />
              </View>
            </View>

            <Text style={label}>{t.fields.startDay}</Text>
            <View style={styles.wrap}>
              {days.map((day) => (
                <Chip
                  key={day}
                  label={day === today ? en.stats.form.today : formatDayShort(day)}
                  selected={day === startDay}
                  onPress={() => setStartDay(day)}
                />
              ))}
            </View>

            <View style={styles.pair}>
              <View style={styles.half}>
                <Text style={label}>{t.fields.startHour}</Text>
                <AppTextInput
                  value={startHour}
                  onChangeText={setStartHour}
                  style={inputStyle}
                  keyboardType="number-pad"
                  maxLength={2}
                  accessibilityLabel={t.fields.startHour}
                />
              </View>
              <View style={styles.half}>
                <Text style={label}>{t.fields.duration}</Text>
                <AppTextInput
                  value={duration}
                  onChangeText={setDuration}
                  style={inputStyle}
                  keyboardType="number-pad"
                  maxLength={2}
                  accessibilityLabel={t.fields.duration}
                />
              </View>
            </View>

            {error ? <Text style={[styles.label, { color: colors.danger }]}>{error}</Text> : null}
            <Button label={busy ? t.saving : t.save} icon="bullhorn-outline" loading={busy} onPress={publish} />
            {id ? <DeleteButton label={t.delete} body={t.deleteConfirm} onConfirm={remove} /> : null}
          </Panel>
        ) : error ? (
          <Text style={[styles.label, { color: colors.danger }]}>{error}</Text>
        ) : (
          <Text style={[styles.label, { color: colors.textFaint }]}>…</Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.md },
  panel: { gap: space.md },
  label: { ...type.label },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pair: { flexDirection: 'row', gap: space.md },
  half: { flex: 1, gap: space.md },
  input: { ...type.body, borderWidth: 1, borderRadius: 6, padding: space.md, minHeight: 44 },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
});
