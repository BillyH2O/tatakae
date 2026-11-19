import { Text } from 'react-native';

import { formatMinuteOfDay, parseTimeOfDay } from '../../domain/blocker/schedule';
import { parseReminderTime } from '../../domain/notifications';
import { en } from '../../i18n/en';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { TimeField } from './TimeField';

/** Empty means "no reminder"; otherwise a 24 h `HH:MM` local time. */
export function isReminderValid(text: string): boolean {
  return text.trim() === '' || parseReminderTime(text.trim()) !== null;
}

/** Normalised value to store: `null` when empty. */
export function reminderValue(text: string): string | null {
  return text.trim() === '' ? null : text.trim();
}

interface Props {
  value: string;
  onChange: (text: string) => void;
  /** Section title already names the field. */
  hideLabel?: boolean;
}

export function ReminderField({ value, onChange, hideLabel = false }: Props) {
  const field = useFormFieldStyles();
  return (
    <>
      {hideLabel ? null : <Text style={field.label}>{en.quests.reminder}</Text>}
      <TimeField
        value={parseTimeOfDay(value)}
        onChange={(minute) => onChange(minute === null ? '' : formatMinuteOfDay(minute))}
        label={en.quests.reminder}
        emptyLabel={en.quests.reminderPlaceholder}
        minuteInterval={5}
      />
    </>
  );
}
