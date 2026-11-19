import { PRODUCT } from '../config/product';
import type { PriorityMission } from '../config/appStateKeys';
import { resolveHabitStyle } from './habitStyle';
import { trackingUnits } from './tracking';
import { addDays } from './time/localDate';
import type { Habit, HabitOccurrence, LocalDate, Task, TaskPriority } from './types';

export interface QuestsConfig {
  todayIncludesOverdue: boolean;
  todayIncludesUndated: boolean;
}

export type QuestTaskRow = {
  task: Task;
  overdue: boolean;
};

export type QuestHabitRow = {
  habit: Habit;
  occurrence: HabitOccurrence;
};

export type QuestRow = { kind: 'task'; task: Task; overdue: boolean } | { kind: 'habit'; habit: Habit; occurrence: HabitOccurrence };

/** `all` shows every quest. `uncategorized` keeps quests with no category. */
export type QuestCategoryFilter =
  | { readonly kind: 'all' }
  | { readonly kind: 'uncategorized' }
  | { readonly kind: 'category'; readonly id: string };

export function questCategoryId(row: QuestRow): string | null {
  return row.kind === 'task' ? row.task.categoryId : row.habit.categoryId;
}

export function questMatchesCategoryFilter(row: QuestRow, filter: QuestCategoryFilter): boolean {
  const categoryId = questCategoryId(row);
  if (filter.kind === 'all') return true;
  if (filter.kind === 'uncategorized') return categoryId === null;
  return categoryId === filter.id;
}

export interface QuestsForDate {
  mission: QuestRow | null;
  active: QuestRow[];
  completed: QuestRow[];
}

export interface QuestKindProgress {
  done: number;
  remaining: number;
}

export interface DailyQuestProgress {
  habits: QuestKindProgress;
  /** Tasks due today (missions), excluding habits. */
  missions: QuestKindProgress;
}

/** Done vs still open for today's habits and task quests. */
export function dailyQuestProgress(quests: QuestsForDate): DailyQuestProgress {
  const count = (rows: QuestRow[], kind: QuestRow['kind']) => rows.filter((row) => row.kind === kind).length;
  return {
    habits: { done: count(quests.completed, 'habit'), remaining: count(quests.active, 'habit') },
    missions: { done: count(quests.completed, 'task'), remaining: count(quests.active, 'task') },
  };
}

export interface MissionTotals {
  done: number;
  total: number;
}

export interface MissionDay extends MissionTotals {
  date: LocalDate;
}

/** Task quests (missions) completed vs due, one entry per day of the inclusive range `[from, to]`. */
export function missionDailyProgress(
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  tasks: readonly Task[],
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  mission: PriorityMission | null,
  config: QuestsConfig = PRODUCT.quests,
): MissionDay[] {
  const days: MissionDay[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const dayOccurrences = occurrences.filter((occurrence) => occurrence.localDate === date);
    const progress = dailyQuestProgress(
      questsForDate(date, today, tasks, habits, dayOccurrences, mission, config),
    );
    days.push({
      date,
      done: progress.missions.done,
      total: progress.missions.done + progress.missions.remaining,
    });
  }
  return days;
}

/** Σ of missions done / due over the days of `days` that fall in `[from, to]`. */
export function sumMissionDays(days: readonly MissionDay[], from: LocalDate, to: LocalDate): MissionTotals {
  let done = 0;
  let total = 0;
  for (const day of days) {
    if (day.date < from || day.date > to) continue;
    done += day.done;
    total += day.total;
  }
  return { done, total };
}

/** Task quests (missions) completed vs due across each day in `[from, to]`. */
export function missionTotalsOverRange(
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  tasks: readonly Task[],
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  mission: PriorityMission | null,
  config: QuestsConfig = PRODUCT.quests,
): MissionTotals {
  return sumMissionDays(
    missionDailyProgress(from, to, today, tasks, habits, occurrences, mission, config),
    from,
    to,
  );
}

const priorityRank = (priority: TaskPriority): number => priority;

function taskTitle(a: Task, b: Task): number {
  return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
}

function sortActiveTasks(tasks: QuestTaskRow[]): QuestTaskRow[] {
  return [...tasks].sort(
    (a, b) => priorityRank(b.task.priority) - priorityRank(a.task.priority) || taskTitle(a.task, b.task),
  );
}

function sortCompletedTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => taskTitle(a, b));
}

function sortHabits(rows: QuestHabitRow[]): QuestHabitRow[] {
  return [...rows].sort((a, b) => a.habit.title.localeCompare(b.habit.title, undefined, { sensitivity: 'base' }));
}

function rowFromMission(
  mission: PriorityMission,
  tasks: readonly Task[],
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  date: LocalDate,
): QuestRow | null {
  // To-dos are a plain list: they never become the priority mission.
  if (mission.kind === 'task') return null;
  const habit = habits.find((h) => h.id === mission.id && h.status === 'active');
  if (!habit) return null;
  const occurrence = occurrences.find((o) => o.habitId === habit.id && o.localDate === date);
  if (!occurrence) return null;
  return { kind: 'habit', habit, occurrence };
}

/** One quest is a single unit: a task or the habit occurrence for that day. */
export function isQuestComplete(row: QuestRow): boolean {
  return row.kind === 'task' ? row.task.status === 'done' : row.occurrence.status === 'done';
}

export interface QuestUnitProgress {
  done: number;
  total: number;
  /** 0..1, from `done` / `total`. */
  ratio: number;
  complete: boolean;
}

/**
 * Counter, bar fill, and completion for one card.
 * A total of 0 is one open unit, so an empty quest never looks finished.
 */
export function questUnitProgress(done: number, total: number): QuestUnitProgress {
  const totalUnits = Math.max(1, total);
  const complete = done >= totalUnits;
  const doneUnits = complete ? totalUnits : Math.min(totalUnits, Math.max(0, done));
  return { done: doneUnits, total: totalUnits, ratio: doneUnits / totalUnits, complete };
}

/** Units shown on the quest card. A finished quest fills its target; otherwise the stored progress. */
export function questRowUnits(row: QuestRow): { done: number; total: number } {
  if (row.kind === 'task') return trackingUnits(row.task.tracking, row.task.progress, row.task.status === 'done');
  return trackingUnits(row.habit.tracking, row.occurrence.progress, row.occurrence.status === 'done');
}

/** Icon and color already stored on the quest. Completion does not change them. */
export interface QuestLook {
  color: string;
  icon: string;
}

/** Look stored on the quest itself. */
export function questLookFor(row: QuestRow, category: { color: string; icon: string } | null): QuestLook {
  void category;
  return resolveHabitStyle(row.kind === 'habit' ? row.habit : row.task);
}

/** Tasks and habit occurrences shown for `date`, with ordering rules from ARCHITECTURE.md §4.8. */
export function questsForDate(
  date: LocalDate,
  today: LocalDate,
  tasks: readonly Task[],
  habits: readonly Habit[],
  occurrences: readonly HabitOccurrence[],
  mission: PriorityMission | null,
  config: QuestsConfig = PRODUCT.quests,
): QuestsForDate {
  const activeTasks: QuestTaskRow[] = [];
  const completedTasks: Task[] = [];
  const activeHabits: QuestHabitRow[] = [];
  const completedHabits: QuestHabitRow[] = [];

  for (const task of tasks) {
    if (task.status === 'archived') continue;
    if (task.status === 'done') {
      if (task.completedLocalDate === date) completedTasks.push(task);
      continue;
    }
    if (task.dueDate === date) {
      activeTasks.push({ task, overdue: false });
      continue;
    }
    if (date === today && config.todayIncludesOverdue && task.dueDate && task.dueDate < today) {
      activeTasks.push({ task, overdue: true });
      continue;
    }
    if (date === today && config.todayIncludesUndated && task.dueDate === null) {
      activeTasks.push({ task, overdue: false });
    }
  }

  for (const occurrence of occurrences) {
    if (occurrence.localDate !== date) continue;
    const habit = habits.find((h) => h.id === occurrence.habitId);
    if (!habit || habit.status === 'archived') continue;
    const row = { habit, occurrence };
    if (occurrence.status === 'done') completedHabits.push(row);
    else activeHabits.push(row);
  }

  const active: QuestRow[] = [
    ...sortActiveTasks(activeTasks).map((row) => ({ kind: 'task' as const, task: row.task, overdue: row.overdue })),
    ...sortHabits(activeHabits).map((row) => ({ kind: 'habit' as const, ...row })),
  ];
  const completed: QuestRow[] = [
    ...sortCompletedTasks(completedTasks).map((task) => ({ kind: 'task' as const, task, overdue: false })),
    ...sortHabits(completedHabits).map((row) => ({ kind: 'habit' as const, ...row })),
  ];

  const missionRow = mission ? rowFromMission(mission, tasks, habits, occurrences, date) : null;
  const withoutMission = (rows: QuestRow[]) =>
    missionRow ? rows.filter((row) => !sameQuestRow(row, missionRow)) : rows;

  const activeWithout = withoutMission(active);
  const completedWithout = withoutMission(completed);
  const orderedActive = missionRow && !isQuestComplete(missionRow) ? [missionRow, ...activeWithout] : activeWithout;

  return {
    mission: missionRow && !isQuestComplete(missionRow) ? missionRow : null,
    active: orderedActive,
    completed: completedWithout,
  };
}

function sameQuestRow(a: QuestRow, b: QuestRow): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'task') return b.kind === 'task' && a.task.id === b.task.id;
  return b.kind === 'habit' && a.occurrence.id === b.occurrence.id;
}

/** Drops missions pointing at archived tasks or inactive habits. */
export function sanitizePriorityMission(
  mission: PriorityMission | null,
  tasks: readonly Task[],
  habits: readonly Habit[],
): PriorityMission | null {
  if (!mission) return null;
  void tasks;
  // To-dos are a plain list: a mission left on one (older data) is dropped.
  if (mission.kind === 'task') return null;
  const habit = habits.find((h) => h.id === mission.id);
  return habit && habit.status === 'active' ? mission : null;
}
