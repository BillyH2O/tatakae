import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { listAllJournalDays } from '../../db/repositories';
import { EMPTY_JOURNAL_DRAFT, JOURNAL_PARTS, journalDraftProgress } from '../../domain/journal';
import { toLocalDate } from '../../domain/time/localDate';
import type { JournalCardIcon, JournalDraft, LocalDate } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { en, formatDayLong, formatDayShortWeekday } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { getJournalCardIcon, setJournalCardIcon } from '../../services/journalService';
import { FeatureScreenHeader } from '../components/FeatureScreenHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { useTheme } from '../theme/ThemeProvider';
import { questPhase, rpgFont, space, type } from '../theme/tokens';
import { WhyNoteLink } from '../why/WhyNoteLink';
import { moodColor } from './MoodPicker';
import { JournalIcon, JournalThemeIcon, MoodFaceIcon } from './JournalIcons';
import { DayCardSteps, JournalDayCard, WriteGemButton } from './JournalDayCard';
import { themeColor } from './ThemeOfDayPicker';

/** Journal glyphs stay white; the card glow brings the color. */
const WHITE_GLYPH = '#FFFFFF';

interface Entry {
  date: LocalDate;
  draft: JournalDraft;
}

/** Journal home: the why, today's card (the daily action), then one quest-style card per past day, newest first. */
export function JournalListScreen({ title }: { title: string }) {
  const router = useRouter();
  const db = useDb();
  const { colors } = useTheme();
  const today = toLocalDate(systemClock.now());
  const days = useQuery(['journal'], listAllJournalDays);
  const cardIcon: JournalCardIcon = useQuery(['settings'], getJournalCardIcon).data ?? 'theme';

  // Today asks for its entry on top until it is complete, then joins the list with the other days.
  const { todayPending, entries } = useMemo(() => {
    const stored: Entry[] = (days.data ?? []).map((day) => ({ date: day.localDate, draft: day }));
    const draft = stored.find((entry) => entry.date === today)?.draft ?? EMPTY_JOURNAL_DRAFT;
    const pending = journalDraftProgress(draft) < JOURNAL_PARTS;
    return {
      todayPending: pending,
      entries: pending ? stored.filter((entry) => entry.date !== today) : stored,
    };
  }, [days.data, today]);

  const open = (date: LocalDate) => router.push(`/journal/${date}` as Href);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <FeatureScreenHeader title={title} showBack />
      <WhyNoteLink />
      {days.data && todayPending ? (
        <JournalDayCard
          title={en.journal.today}
          subtitle={formatDayShortWeekday(today)}
          subtitleColor={colors.textMuted}
          tint={colors.secondary}
          finished={false}
          effect="pulsar"
          renderGlyph={(_color, size) => <MaterialCommunityIcons name="help" size={size + 2} color={WHITE_GLYPH} />}
          trailing={
            <WriteGemButton
              label={en.journal.writeShort}
              color={colors.secondary}
              onPress={() => open(today)}
              accessibilityLabel={en.journal.writeToday}
            />
          }
          onPress={() => open(today)}
          accessibilityLabel={en.journal.writeToday}
        />
      ) : null}

      <View style={styles.sectionRow}>
        <Text style={[styles.section, { color: colors.secondary }]} accessibilityRole="header">
          {en.journal.entriesTitle}
        </Text>
        <View style={styles.toggle}>
          <SegmentedControl<JournalCardIcon>
            options={[
              { value: 'theme', label: en.journal.cardIconTheme, icon: 'compass-outline' },
              { value: 'mood', label: en.journal.cardIconMood, icon: 'emoticon-outline' },
            ]}
            value={cardIcon}
            onChange={(next) => void setJournalCardIcon(db, systemClock, next)}
            accessibilityLabel={en.journal.cardIconLabel}
            compact
          />
        </View>
      </View>
      <View style={styles.list}>
        {entries.map(({ date, draft }) => {
          const done = journalDraftProgress(draft);
          const day = formatDayShortWeekday(date);
          const mood = draft.mood ? en.journal.moods[draft.mood] : null;
          // The preferred icon when the day has it, else the other one, else a neutral face.
          const showTheme = draft.mainTheme !== null && (cardIcon === 'theme' || draft.mood === null);
          const tint =
            showTheme && draft.mainTheme
              ? themeColor(draft.mainTheme, colors)
              : draft.mood
                ? moodColor(draft.mood, colors)
                : colors.secondary;
          const phase = questPhase(done, JOURNAL_PARTS);
          const meta = [draft.mainTheme ? en.journal.themes[draft.mainTheme].label : '', mood ?? '']
            .filter((part) => part !== '')
            .join(' · ');
          return (
            <JournalDayCard
              key={date}
              title={day}
              subtitle={meta || en.journal.notWrittenYet}
              subtitleColor={meta ? tint : colors.textFaint}
              tint={tint}
              finished={phase === 'done'}
              effect={phase === 'done' ? 'travel' : 'pulsar'}
              renderGlyph={(_color, size) =>
                showTheme && draft.mainTheme ? (
                  <JournalThemeIcon theme={draft.mainTheme} color={WHITE_GLYPH} size={size + 2} />
                ) : draft.mood ? (
                  <MoodFaceIcon mood={draft.mood} color={WHITE_GLYPH} size={size + 4} />
                ) : (
                  <JournalIcon name="mood" color={WHITE_GLYPH} size={size} />
                )
              }
              trailing={
                <DayCardSteps
                  label={en.journal.stepsProgress(done, JOURNAL_PARTS)}
                  color={done > 0 ? tint : colors.textMuted}
                />
              }
              onPress={() => open(date)}
              accessibilityLabel={en.journal.entryA11y(formatDayLong(date), mood, done, JOURNAL_PARTS)}
            />
          );
        })}
      </View>
      {days.data && entries.length === 0 ? (
        <Text style={[styles.empty, { color: colors.textFaint }]}>{en.journal.emptyList}</Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.md },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    marginTop: space.sm,
  },
  section: { ...type.h2, fontSize: 13.5, lineHeight: 17, fontFamily: rpgFont.hud },
  toggle: { width: 190 },
  list: { gap: space.md },
  empty: { ...type.caption, textAlign: 'center' },
});
