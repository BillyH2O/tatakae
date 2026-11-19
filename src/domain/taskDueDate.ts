import { addDays } from './time/localDate';
import type { LocalDate } from './types';

export type TaskDueDraft =
  | { kind: 'none' }
  | { kind: 'today' }
  | { kind: 'tomorrow' }
  | { kind: 'date'; date: LocalDate };

export function taskDueDraftFromDate(due: LocalDate | null, today: LocalDate): TaskDueDraft {
  if (due === null) return { kind: 'none' };
  if (due === today) return { kind: 'today' };
  if (due === addDays(today, 1)) return { kind: 'tomorrow' };
  return { kind: 'date', date: due };
}

export function resolveTaskDueDate(draft: TaskDueDraft, today: LocalDate): LocalDate | null {
  switch (draft.kind) {
    case 'none':
      return null;
    case 'today':
      return today;
    case 'tomorrow':
      return addDays(today, 1);
    case 'date':
      return draft.date;
  }
}

export function selectedDueDate(draft: TaskDueDraft, today: LocalDate): LocalDate | null {
  return resolveTaskDueDate(draft, today);
}

/** Collapse calendar picks into today / tomorrow when they match. */
export function taskDueDraftFromPickedDate(date: LocalDate, today: LocalDate): TaskDueDraft {
  return taskDueDraftFromDate(date, today);
}
