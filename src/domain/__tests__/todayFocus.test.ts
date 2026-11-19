import { questsForDate } from '../quests';
import { todayQuestFocusRows } from '../todayFocus';
import { resolveTracking } from '../tracking';
import type { Task } from '../types';
import { asLocalDate as d } from '../time/localDate';

const today = d('2026-10-22');

const task = (partial: Partial<Task> & Pick<Task, 'id' | 'title'>): Task => ({
  categoryId: null,
  color: '#4C9BFF',
  icon: 'repeat',
  dueDate: today,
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

describe('todayQuestFocusRows', () => {
  it('maps focus onto today’s quests and sorts by duration', () => {
    const tasks = [task({ id: 't1', title: 'Read' }), task({ id: 't2', title: 'Code' })];
    const quests = questsForDate(today, today, tasks, [], [], null);
    const rows = todayQuestFocusRows(
      quests,
      [
        { taskId: 't1', habitOccurrenceId: null, focusedSec: 600 },
        { taskId: 't2', habitOccurrenceId: null, focusedSec: 1800 },
      ],
      tasks,
      [],
      [],
      [],
      'Free',
      '#4C9BFF',
    );
    expect(rows.map((r) => r.label)).toEqual(['Code', 'Read']);
    expect(rows[0]?.focusedSec).toBe(1800);
    expect(rows[0]?.ratio).toBe(1);
  });
});
