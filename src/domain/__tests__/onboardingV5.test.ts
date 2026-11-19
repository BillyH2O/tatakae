import { formatCountdown, msUntilMidnight, playerRank, PREPARATION_NOW_ID, preparationQuests } from '../onboardingV5';

describe('playerRank', () => {
  const levels = [1, 5, 10, 20, 35, 50];

  it('has no rank before the awakening', () => {
    expect(playerRank(0, levels)).toBeNull();
  });

  it('reads E at level 1 and climbs to S', () => {
    expect(playerRank(1, levels)).toBe('E');
    expect(playerRank(4, levels)).toBe('E');
    expect(playerRank(5, levels)).toBe('D');
    expect(playerRank(34, levels)).toBe('B');
    expect(playerRank(99, levels)).toBe('S');
  });

  it('survives a bad level', () => {
    expect(playerRank(Number.NaN, levels)).toBeNull();
  });
});

describe('msUntilMidnight / formatCountdown', () => {
  it('counts down to the next local midnight', () => {
    const now = new Date(2026, 10, 12, 21, 30, 15);
    expect(formatCountdown(msUntilMidnight(now))).toBe('02:29:45');
  });

  it('pads and never goes negative', () => {
    expect(formatCountdown(5_000)).toBe('00:00:05');
    expect(formatCountdown(-1)).toBe('00:00:00');
  });
});

describe('preparationQuests', () => {
  const titles = { now: 'Drink water', focus: '25 min of focus', fight: (id: string) => `Quest ${id}` };

  it('opens on the quest done right now, then the lead domain, then focus', () => {
    const quests = preparationQuests(['work', 'health'], titles);
    expect(quests.map((quest) => quest.id)).toEqual([PREPARATION_NOW_ID, 'prep-work', 'prep-focus']);
    expect(quests[1]).toMatchObject({ title: 'Quest work', icon: 'briefcase', kind: 'check' });
    expect(quests[2]).toMatchObject({ kind: 'metric', metric: 'focus_minutes', target: 25 });
  });

  it('falls back to the default domain with no fight picked', () => {
    expect(preparationQuests([], titles)).toHaveLength(3);
  });
});
