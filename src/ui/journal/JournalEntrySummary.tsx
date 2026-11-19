import { StyleSheet, Text, View } from 'react-native';

import { energyLevel } from '../../domain/journal';
import { JOURNAL_FIELDS, type JournalDraft } from '../../domain/types';
import { en } from '../../i18n/en';
import { useTheme } from '../theme/ThemeProvider';
import { rpgFont, space, type } from '../theme/tokens';
import { energyColor } from './EnergyPicker';
import { moodColor } from './MoodPicker';
import { themeColor } from './ThemeOfDayPicker';

/**
 * Day description on a journal card: main theme, mood and energy in their own colours, then the first
 * written part as a two-line excerpt ("What I accomplished today — Ran 5 km…").
 */
export function JournalEntrySummary({ draft }: { draft: JournalDraft }) {
  const { colors } = useTheme();
  const first = JOURNAL_FIELDS.find((field) => draft[field].trim() !== '');
  const written = JOURNAL_FIELDS.filter((field) => draft[field].trim() !== '').length;
  const hasFeeling = draft.mood !== null || draft.energy !== null || draft.mainTheme !== null;
  const tags: { key: string; label: string; color: string }[] = [];
  if (draft.mainTheme) {
    tags.push({
      key: 'theme',
      label: en.journal.themes[draft.mainTheme].label,
      color: themeColor(draft.mainTheme, colors),
    });
  }
  if (draft.mood) tags.push({ key: 'mood', label: en.journal.moods[draft.mood], color: moodColor(draft.mood, colors) });
  if (draft.energy !== null) {
    tags.push({
      key: 'energy',
      label: en.journal.energyLevels[energyLevel(draft.energy)] ?? '',
      color: energyColor(draft.energy, colors),
    });
  }

  if (!hasFeeling && !first) {
    return <Text style={[styles.excerpt, { color: colors.textFaint }]}>{en.journal.notWrittenYet}</Text>;
  }

  return (
    <View style={styles.wrap}>
      {hasFeeling ? (
        <Text style={styles.feeling} numberOfLines={1}>
          {tags.map((tag, index) => (
            <Text key={tag.key}>
              {index > 0 ? <Text style={{ color: colors.textFaint }}>{'  ·  '}</Text> : null}
              <Text style={{ color: tag.color }}>{tag.label}</Text>
            </Text>
          ))}
        </Text>
      ) : null}
      {first ? (
        <Text style={[styles.excerpt, { color: colors.textMuted }]} numberOfLines={2}>
          <Text style={{ color: colors.text }}>{en.journal.fields[first].title}</Text>
          {` — ${draft[first].trim().replace(/\s+/g, ' ')}`}
        </Text>
      ) : null}
      {written > 1 ? (
        <Text style={[styles.more, { color: colors.textFaint }]}>{en.journal.moreNotes(written - 1)}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 2, marginTop: space.xs },
  feeling: { ...type.caption, fontFamily: rpgFont.hudMedium, letterSpacing: 0.3 },
  excerpt: { ...type.caption, lineHeight: 17, marginTop: 2 },
  more: { ...type.caption, fontSize: 11, fontStyle: 'italic' },
});
