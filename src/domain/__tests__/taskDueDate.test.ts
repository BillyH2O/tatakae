import { taskDueDraftFromDate, resolveTaskDueDate } from '../taskDueDate';
import { addDays, asLocalDate as d } from '../time/localDate';

const today = d('2026-10-29');

describe('taskDueDate', () => {
  it('round-trips presets', () => {
    expect(resolveTaskDueDate({ kind: 'none' }, today)).toBeNull();
    expect(resolveTaskDueDate({ kind: 'today' }, today)).toBe(today);
    expect(resolveTaskDueDate({ kind: 'tomorrow' }, today)).toBe(addDays(today, 1));
  });

  it('maps stored dates to drafts', () => {
    expect(taskDueDraftFromDate(null, today)).toEqual({ kind: 'none' });
    expect(taskDueDraftFromDate(today, today)).toEqual({ kind: 'today' });
    expect(taskDueDraftFromDate(addDays(today, 1), today)).toEqual({ kind: 'tomorrow' });
    expect(taskDueDraftFromDate(d('2026-11-15'), today)).toEqual({ kind: 'date', date: d('2026-11-15') });
  });
});
