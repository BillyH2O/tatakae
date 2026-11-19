import { energyLevel, JOURNAL_ENERGY_LEVELS } from '../../domain/journal';
import { en } from '../../i18n/en';
import type { ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { FaceScale } from './FaceScale';
import { EnergyFaceIcon } from './JournalIcons';
import { JournalNoNote } from './JournalNoNote';
import { JournalSection } from './JournalSection';

/** Colour of a stored energy value, from the journal scale (drained red → charged green). */
export function energyColor(value: number, colors: ThemeColors): string {
  return colors.journalScale[energyLevel(value)] ?? colors.secondary;
}

interface Props {
  value: number | null;
  onChange: (energy: number | null) => void;
  /** Shows the choice without letting it change (validated day). */
  readOnly?: boolean;
}

/** Self-rated energy as five faces, drained to charged, each in its own colour. */
export function EnergyPicker({ value, onChange, readOnly }: Props) {
  const { colors } = useTheme();
  return (
    <JournalSection icon="energy" title={en.journal.energyTitle}>
      {readOnly && value === null ? (
        <JournalNoNote />
      ) : (
        <FaceScale
          options={JOURNAL_ENERGY_LEVELS.map((energy, level) => ({
            key: energy,
            label: en.journal.energyLevels[level] ?? '',
            color: colors.journalScale[level] ?? colors.secondary,
            renderFace: (color, size) => <EnergyFaceIcon level={level} color={color} size={size} />,
          }))}
          value={value === null ? null : (JOURNAL_ENERGY_LEVELS[energyLevel(value)] ?? null)}
          onChange={onChange}
          readOnly={readOnly}
          optionA11y={en.journal.energyA11y}
        />
      )}
    </JournalSection>
  );
}
