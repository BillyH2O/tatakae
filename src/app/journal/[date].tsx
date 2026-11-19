import { useLocalSearchParams } from 'expo-router';

import { asLocalDate, toLocalDate } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { WhyJournalScreen } from '../../ui/why/WhyJournalScreen';

/** A bad or future date opens today. */
function parseDay(raw: string | undefined, today: LocalDate): LocalDate {
  try {
    const date = asLocalDate(raw ?? '');
    return date > today ? today : date;
  } catch {
    return today;
  }
}

export default function JournalDayScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const today = toLocalDate(systemClock.now());
  return <WhyJournalScreen title={en.training.journal.title} initialDate={parseDay(date, today)} />;
}
