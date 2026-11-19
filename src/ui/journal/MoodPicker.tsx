import { JOURNAL_MOODS, type JournalMood } from '../../domain/types';
import { en } from '../../i18n/en';
import type { ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { FaceScale } from './FaceScale';
import { MoodFaceIcon } from './JournalIcons';

/** Colour of a mood, from the journal scale (worst red → best green). */
export function moodColor(mood: JournalMood, colors: ThemeColors): string {
  return colors.journalScale[JOURNAL_MOODS.indexOf(mood)] ?? colors.secondary;
}

interface Props {
  value: JournalMood | null;
  onChange: (mood: JournalMood | null) => void;
  readOnly?: boolean;
}

/** Five mood faces, worst to best, each in its own colour. */
export function MoodPicker({ value, onChange, readOnly }: Props) {
  const { colors } = useTheme();
  return (
    <FaceScale
      options={JOURNAL_MOODS.map((mood) => ({
        key: mood,
        label: en.journal.moods[mood],
        color: moodColor(mood, colors),
        renderFace: (color, size) => <MoodFaceIcon mood={mood} color={color} size={size} />,
      }))}
      value={value}
      onChange={onChange}
      readOnly={readOnly}
      optionA11y={en.journal.moodA11y}
    />
  );
}
