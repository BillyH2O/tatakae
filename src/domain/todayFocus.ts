import type { QuestsForDate } from './quests';
import type { Category, Habit, HabitOccurrence, Task } from './types';

export interface QuestFocusLink {
  taskId: string | null;
  habitOccurrenceId: string | null;
  focusedSec: number;
}

export interface TodayQuestFocusRow {
  key: string;
  label: string;
  color: string;
  focusedSec: number;
  ratio: number;
  kind: 'task' | 'habit' | 'other';
}

function taskColor(task: Task, categories: readonly Category[], fallback: string): string {
  if (!task.categoryId) return fallback;
  return categories.find((c) => c.id === task.categoryId)?.color ?? fallback;
}

/** Focus per today's quest (and unattributed focus), sorted by time spent. */
export function todayQuestFocusRows(
  quests: QuestsForDate,
  links: readonly QuestFocusLink[],
  tasks: readonly Task[],
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  categories: readonly Category[],
  freeLabel: string,
  defaultColor: string,
): TodayQuestFocusRow[] {
  const taskSec = new Map<string, number>();
  const habitSec = new Map<string, number>();
  let freeSec = 0;
  for (const link of links) {
    if (link.focusedSec <= 0) continue;
    if (link.taskId) taskSec.set(link.taskId, (taskSec.get(link.taskId) ?? 0) + link.focusedSec);
    else if (link.habitOccurrenceId) {
      habitSec.set(link.habitOccurrenceId, (habitSec.get(link.habitOccurrenceId) ?? 0) + link.focusedSec);
    } else freeSec += link.focusedSec;
  }

  const questRows = [...quests.active, ...quests.completed];
  const coveredTasks = new Set<string>();
  const coveredHabits = new Set<string>();
  const rows: Omit<TodayQuestFocusRow, 'ratio'>[] = [];

  for (const row of questRows) {
    if (row.kind === 'task') {
      coveredTasks.add(row.task.id);
      rows.push({
        key: `t:${row.task.id}`,
        label: row.task.title,
        color: taskColor(row.task, categories, defaultColor),
        focusedSec: taskSec.get(row.task.id) ?? 0,
        kind: 'task',
      });
    } else {
      coveredHabits.add(row.occurrence.id);
      rows.push({
        key: `h:${row.occurrence.id}`,
        label: row.habit.title,
        color: row.habit.color,
        focusedSec: habitSec.get(row.occurrence.id) ?? 0,
        kind: 'habit',
      });
    }
  }

  for (const [taskId, sec] of taskSec) {
    if (coveredTasks.has(taskId)) continue;
    const task = tasks.find((t) => t.id === taskId);
    rows.push({
      key: `t:${taskId}`,
      label: task?.title ?? taskId,
      color: task ? taskColor(task, categories, defaultColor) : defaultColor,
      focusedSec: sec,
      kind: 'task',
    });
  }

  for (const [occurrenceId, sec] of habitSec) {
    if (coveredHabits.has(occurrenceId)) continue;
    const occurrence = occurrences.find((o) => o.id === occurrenceId);
    const habit = occurrence ? habits.find((h) => h.id === occurrence.habitId) : undefined;
    rows.push({
      key: `h:${occurrenceId}`,
      label: habit?.title ?? occurrenceId,
      color: habit?.color ?? defaultColor,
      focusedSec: sec,
      kind: 'habit',
    });
  }

  if (freeSec > 0) {
    rows.push({ key: 'free', label: freeLabel, color: defaultColor, focusedSec: freeSec, kind: 'other' });
  }

  rows.sort((a, b) => b.focusedSec - a.focusedSec || a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  const max = Math.max(0, ...rows.map((r) => r.focusedSec));
  return rows.map((row) => ({ ...row, ratio: max > 0 ? row.focusedSec / max : 0 }));
}
