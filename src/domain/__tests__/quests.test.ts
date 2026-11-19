import {
  dailyQuestProgress,
  isQuestComplete,
  missionTotalsOverRange,
  questCategoryId,
  questLookFor,
  questMatchesCategoryFilter,
  questRowUnits,
  type QuestRow,
  questsForDate,
  questUnitProgress,
  sanitizePriorityMission,
} from '../quests';
import { addDays, asLocalDate as d } from '../time/localDate';
import { resolveTracking } from '../tracking';
import type { Habit, HabitOccurrence, Task } from '../types';

const today = d('2026-10-22');

const task = (partial: Partial<Task> & Pick<Task, 'id' | 'title'>): Task => ({
  categoryId: null,
  color: '#4C9BFF',
  icon: 'repeat',
  dueDate: null,
  priority: 1,
  status: 'open',
  completedAt: null,
  completedLocalDate: null,
  progress: 0,
  tracking: resolveTracking({}),
  createdAt: 0,
  updatedAt: 0,
  ...partial,
});

describe('questsForDate', () => {
  it('includes overdue tasks on today only', () => {
    const tasks = [task({ id: 't1', title: 'Late', dueDate: d('2026-10-21') })];
    const view = questsForDate(today, today, tasks, [], [], null);
    expect(view.active).toHaveLength(1);
    expect(view.active[0]?.kind).toBe('task');
    if (view.active[0]?.kind === 'task') expect(view.active[0].overdue).toBe(true);

    const past = questsForDate(d('2026-10-21'), today, tasks, [], [], null);
    expect(past.active).toHaveLength(1);
    if (past.active[0]?.kind === 'task') expect(past.active[0].overdue).toBe(false);
  });

  it('puts completed tasks on their completion day', () => {
    const tasks = [
      task({ id: 't1', title: 'Done', status: 'done', completedLocalDate: d('2026-10-21') }),
    ];
    const view = questsForDate(d('2026-10-21'), today, tasks, [], [], null);
    expect(view.completed).toHaveLength(1);
  });

  it('never makes a to-do the priority mission', () => {
    const tasks = [
      task({ id: 'a', title: 'A', priority: 2 }),
      task({ id: 'b', title: 'B', priority: 0 }),
    ];
    const view = questsForDate(today, today, tasks, [], [], { kind: 'task', id: 'b' });
    expect(view.mission).toBeNull();
    if (view.active[0]?.kind === 'task') expect(view.active[0].task.id).toBe('a');
  });
});

describe('dailyQuestProgress', () => {
  it('counts habits and tasks separately', () => {
    const quests = questsForDate(
      today,
      today,
      [task({ id: 't1', title: 'M', dueDate: today, status: 'done', completedLocalDate: today })],
      [],
      [],
      null,
    );
    expect(dailyQuestProgress(quests)).toEqual({
      habits: { done: 0, remaining: 0 },
      missions: { done: 1, remaining: 0 },
    });
  });
});

describe('missionTotalsOverRange', () => {
  it('sums missions across days', () => {
    const day2 = addDays(today, 1);
    const totals = missionTotalsOverRange(
      today,
      day2,
      today,
      [
        task({ id: 't1', title: 'A', dueDate: today, status: 'done', completedLocalDate: today }),
        task({ id: 't2', title: 'B', dueDate: day2, status: 'open' }),
      ],
      [],
      [],
      null,
    );
    expect(totals).toEqual({ done: 1, total: 2 });
  });
});

describe('questUnitProgress', () => {
  it('stays open at 0/1 and fills at 1/1', () => {
    expect(questUnitProgress(0, 1)).toEqual({ done: 0, total: 1, ratio: 0, complete: false });
    expect(questUnitProgress(1, 1)).toEqual({ done: 1, total: 1, ratio: 1, complete: true });
  });

  it('treats a zero total as one open unit and clamps overflow', () => {
    expect(questUnitProgress(0, 0)).toEqual({ done: 0, total: 1, ratio: 0, complete: false });
    expect(questUnitProgress(3, 1)).toEqual({ done: 1, total: 1, ratio: 1, complete: true });
  });
});

describe('isQuestComplete', () => {
  const habit: Habit = {
    id: 'h1',
    title: 'Read',
    color: '#7C6CFF',
    icon: 'book-open-variant',
    categoryId: null,
    weekdaysMask: 127,
    reminderTime: null,
    status: 'active',
    polarity: 'build',
    startLocalDate: today,
    archivedLocalDate: null,
    tracking: resolveTracking({}),
    createdAt: 0,
    updatedAt: 0,
  };
  const occurrence = (status: HabitOccurrence['status']): HabitOccurrence => ({
    id: 'o1',
    habitId: habit.id,
    localDate: today,
    status,
    completedAt: null,
    progress: 0,
    createdAt: 0,
    updatedAt: 0,
  });

  it('follows the stored task or occurrence status', () => {
    const openTask: QuestRow = { kind: 'task', task: task({ id: 't1', title: 'T' }), overdue: false };
    const doneTask: QuestRow = {
      kind: 'task',
      task: task({ id: 't1', title: 'T', status: 'done', completedLocalDate: today }),
      overdue: false,
    };
    const pending: QuestRow = { kind: 'habit', habit, occurrence: occurrence('pending') };
    const done: QuestRow = { kind: 'habit', habit, occurrence: occurrence('done') };
    expect(isQuestComplete(openTask)).toBe(false);
    expect(isQuestComplete(doneTask)).toBe(true);
    expect(questRowUnits(openTask)).toEqual({ done: 0, total: 1 });
    expect(questRowUnits(done)).toEqual({ done: 1, total: 1 });
    expect(isQuestComplete(pending)).toBe(false);
    expect(questLookFor(pending, null)).toEqual({ color: habit.color, icon: habit.icon });
    expect(questLookFor(done, null)).toEqual({ color: habit.color, icon: habit.icon });
    const category = { color: '#E2B144', icon: 'school' };
    expect(questLookFor(openTask, category)).toEqual({ color: '#4C9BFF', icon: 'repeat' });
    expect(questLookFor(doneTask, category)).toEqual({ color: '#4C9BFF', icon: 'repeat' });
    expect(questLookFor(openTask, null)).toEqual({ color: '#4C9BFF', icon: 'repeat' });
  });
});

describe('questMatchesCategoryFilter', () => {
  const habit: Habit = {
    id: 'h1',
    title: 'Read',
    color: '#7C6CFF',
    icon: 'book-open-variant',
    categoryId: 'sport',
    weekdaysMask: 127,
    reminderTime: null,
    status: 'active',
    polarity: 'build',
    startLocalDate: today,
    archivedLocalDate: null,
    tracking: resolveTracking({}),
    createdAt: 0,
    updatedAt: 0,
  };
  const plain: QuestRow = { kind: 'task', task: task({ id: 't1', title: 'T' }), overdue: false };
  const study: QuestRow = {
    kind: 'task',
    task: task({ id: 't2', title: 'S', categoryId: 'study' }),
    overdue: false,
  };
  const sport: QuestRow = {
    kind: 'habit',
    habit,
    occurrence: {
      id: 'o1',
      habitId: habit.id,
      localDate: today,
      status: 'pending',
      completedAt: null,
      progress: 0,
      createdAt: 0,
      updatedAt: 0,
    },
  };

  it('keeps every quest for all, and only matching categories otherwise', () => {
    expect(questCategoryId(sport)).toBe('sport');
    expect(questMatchesCategoryFilter(plain, { kind: 'all' })).toBe(true);
    expect(questMatchesCategoryFilter(study, { kind: 'all' })).toBe(true);
    expect(questMatchesCategoryFilter(plain, { kind: 'uncategorized' })).toBe(true);
    expect(questMatchesCategoryFilter(study, { kind: 'uncategorized' })).toBe(false);
    expect(questMatchesCategoryFilter(study, { kind: 'category', id: 'study' })).toBe(true);
    expect(questMatchesCategoryFilter(sport, { kind: 'category', id: 'sport' })).toBe(true);
    expect(questMatchesCategoryFilter(sport, { kind: 'category', id: 'study' })).toBe(false);
  });
});

describe('sanitizePriorityMission', () => {
  it('clears invalid missions', () => {
    const tasks = [task({ id: 't1', title: 'T', status: 'done' })];
    expect(sanitizePriorityMission({ kind: 'task', id: 't1' }, tasks, [])).toBeNull();
  });

  it('drops a mission on an open to-do', () => {
    const tasks = [task({ id: 't1', title: 'T' })];
    expect(sanitizePriorityMission({ kind: 'task', id: 't1' }, tasks, [])).toBeNull();
  });
});
