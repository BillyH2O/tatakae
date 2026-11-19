import { toLocalDate } from '../../domain/time/localDate';
import { en, formatDayShort, formatDuration, formatTimeOfDay } from '../../i18n/en';
import type { HistoryItem } from '../../services/blockerService';

/** Pieces of one blocking history item, already formatted. */
export function blockerHistoryParts(item: HistoryItem): {
  key: string;
  source: string;
  when: string;
  outcome: string;
  duration: string;
} {
  const start = item.kind === 'manual' ? item.session.startedAt : item.entry.startedAt;
  const end = item.kind === 'manual' ? (item.session.endedAt ?? item.session.plannedEndAt) : item.entry.endedAt;
  const outcome = item.kind === 'manual' ? item.session.status : item.entry.outcome;
  const duration =
    item.kind === 'pomodoro' && item.entry.durationSec !== null
      ? formatDuration(item.entry.durationSec)
      : formatDuration((end - start) / 1000);
  return {
    key: `${item.kind}:${item.kind === 'manual' ? item.session.id : item.entry.id}`,
    source: en.blocker.history.source[item.kind],
    when: en.blocker.history.row(formatDayShort(toLocalDate(start)), formatTimeOfDay(start), formatTimeOfDay(end)),
    outcome: en.blocker.history.outcome[outcome],
    duration,
  };
}

/** One line of blocking history: source, day and time span, then outcome and duration. */
export function blockerHistoryRow(item: HistoryItem): { key: string; title: string; value: string } {
  const parts = blockerHistoryParts(item);
  return { key: parts.key, title: `${parts.source} · ${parts.when}`, value: `${parts.outcome} · ${parts.duration}` };
}
