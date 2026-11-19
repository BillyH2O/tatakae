import {
  type Campaign,
  campaignCells,
  campaignDayNumber,
  campaignDayResult,
  campaignEndDay,
  campaignPhase,
  campaignSummary,
  checkCampaignDraft,
  countedDaysSoFar,
  parseCampaigns,
} from '../campaigns';
import { asLocalDate as d } from '../time/localDate';

const LIMITS = {
  maxTitleLength: 60,
  maxDescriptionLength: 400,
  maxImageLength: 500,
  maxDays: 120,
  maxDayXp: 200,
  maxFinishXp: 2000,
  maxQuests: 8,
  maxQuestTitleLength: 60,
  maxTarget: 10_000,
};

const ARC: Campaign = {
  id: 'winter',
  title: 'Winter Arc',
  description: '',
  image: 'lib:07',
  color: '#4C9BFF',
  startDay: d('2026-12-01'),
  days: 66,
  dayXp: 15,
  finishXp: 300,
  quests: [
    { id: 'wake', title: 'Up at 6', icon: 'alarm', kind: 'check' },
    { id: 'focus', title: '25 min of focus', icon: 'timer-outline', kind: 'metric', metric: 'focus_minutes', target: 25 },
  ],
};

const SHORT: Campaign = { ...ARC, id: 'short', days: 5 };

describe('parseCampaigns', () => {
  it('keeps sound campaigns, soonest start first', () => {
    const later = { ...ARC, id: 'later', startDay: '2027-01-01' };
    expect(parseCampaigns({ campaigns: [later, ARC] }, LIMITS).map((c) => c.id)).toEqual(['winter', 'later']);
  });

  it('skips a quest with an unknown measure but keeps the campaign', () => {
    const newer = { ...ARC, quests: [...ARC.quests, { id: 'steps', title: 'Walk', icon: 'walk', kind: 'metric', metric: 'steps', target: 9 }] };
    expect(parseCampaigns({ campaigns: [newer] }, LIMITS)[0]?.quests.map((q) => q.id)).toEqual(['wake', 'focus']);
  });

  it.each([
    ['an impossible start day', { startDay: '2026-02-30' }],
    ['an http image', { image: 'http://example.com/a.jpg' }],
    ['a bad color', { color: 'blue' }],
    ['no quest', { quests: [] }],
    ['too many days', { days: 121 }],
  ])('drops a campaign with %s', (_label, over) => {
    expect(parseCampaigns({ campaigns: [{ ...ARC, ...over }] }, LIMITS)).toEqual([]);
  });

  it('reads nothing from a malformed payload', () => {
    expect(parseCampaigns(null, LIMITS)).toEqual([]);
    expect(parseCampaigns({ campaigns: 'x' }, LIMITS)).toEqual([]);
  });
});

describe('calendar', () => {
  it('ends on its last day and knows its phase', () => {
    expect(campaignEndDay(ARC)).toBe('2027-02-04');
    expect(campaignPhase(ARC, d('2026-11-30'))).toBe('upcoming');
    expect(campaignPhase(ARC, d('2026-12-01'))).toBe('running');
    expect(campaignPhase(ARC, d('2027-02-04'))).toBe('running');
    expect(campaignPhase(ARC, d('2027-02-05'))).toBe('ended');
  });

  it('numbers the days within [1, days]', () => {
    expect(campaignDayNumber(ARC, d('2026-11-20'))).toBe(1);
    expect(campaignDayNumber(ARC, d('2026-12-23'))).toBe(23);
    expect(campaignDayNumber(ARC, d('2027-03-01'))).toBe(66);
  });

  it('counts from the day the player joined, up to today', () => {
    expect(countedDaysSoFar(SHORT, d('2026-11-15'), d('2026-12-02'))).toEqual(['2026-12-01', '2026-12-02']);
    expect(countedDaysSoFar(SHORT, d('2026-12-03'), d('2026-12-04'))).toEqual(['2026-12-03', '2026-12-04']);
    expect(countedDaysSoFar(SHORT, d('2026-11-15'), d('2026-12-20'))).toHaveLength(5);
    expect(countedDaysSoFar(SHORT, d('2026-11-15'), d('2026-11-20'))).toEqual([]);
  });
});

describe('one day', () => {
  it('is complete when every quest is done; a metric is capped at its target', () => {
    const day = d('2026-12-02');
    const partial = campaignDayResult(day, ARC.quests, new Set(['wake']), new Map([['focus', 10]]));
    expect(partial).toMatchObject({ done: 1, total: 2, complete: false });
    const full = campaignDayResult(day, ARC.quests, new Set(['wake']), new Map([['focus', 90]]));
    expect(full.complete).toBe(true);
    expect(full.quests[1]?.value).toBe(25);
  });
});

describe('whole campaign', () => {
  const result = (day: string, complete: boolean, done = complete ? 2 : 0) =>
    campaignDayResult(
      d(day),
      ARC.quests,
      new Set(done >= 1 ? ['wake'] : []),
      new Map([['focus', done >= 2 ? 25 : 0]]),
    );

  it('fills the grid: before joining, missed, partial, complete, today, future', () => {
    const results = new Map(
      [result('2026-12-02', true), result('2026-12-03', false, 1), result('2026-12-04', false)].map((r) => [r.day, r]),
    );
    const cells = campaignCells(SHORT, d('2026-12-02'), d('2026-12-05'), results).map((cell) => cell.state);
    expect(cells).toEqual(['notJoined', 'complete', 'partial', 'missed', 'today']);
    expect(campaignCells(SHORT, null, d('2026-12-02'), new Map()).map((c) => c.state)).toEqual([
      'notJoined',
      'today',
      'future',
      'future',
      'future',
    ]);
  });

  it('does not lose today before midnight, and counts streaks', () => {
    const results = [
      result('2026-12-01', true),
      result('2026-12-02', false),
      result('2026-12-03', true),
      result('2026-12-04', true),
      result('2026-12-05', false),
    ];
    const running = campaignSummary(results, ARC.quests, d('2026-12-05'), 'running', 0.8);
    expect(running).toMatchObject({ settled: 4, complete: 3, rate: 0.75, bestStreak: 2, currentStreak: 2, success: false });
    expect(running.perQuest).toEqual([
      { questId: 'wake', done: 3 },
      { questId: 'focus', done: 3 },
    ]);
  });

  it('succeeds only once ended at or above the rate', () => {
    const all = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map((day, i) => result(day, i !== 2));
    expect(campaignSummary(all, ARC.quests, d('2026-12-06'), 'ended', 0.8)).toMatchObject({ rate: 0.8, success: true });
    expect(campaignSummary(all, ARC.quests, d('2026-12-05'), 'running', 0.8).success).toBe(false);
    expect(campaignSummary([], ARC.quests, d('2026-12-06'), 'ended', 0.8).success).toBe(false);
  });
});

describe('checkCampaignDraft', () => {
  const draft = { ...ARC } as Omit<Campaign, 'id'>;
  it('accepts a sound draft', () => expect(checkCampaignDraft(draft, LIMITS)).toBeNull());
  it.each([
    ['titleEmpty', { title: ' ' }],
    ['image', { image: 'ftp://x' }],
    ['days', { days: 0 }],
    ['dayXp', { dayXp: 201 }],
    ['noQuest', { quests: [] }],
    ['questTitle', { quests: [{ id: 'a', title: '', icon: 'star', kind: 'check' as const }] }],
    [
      'questTarget',
      { quests: [{ id: 'a', title: 'A', icon: 'star', kind: 'metric' as const, metric: 'focus_minutes' as const, target: 0 }] },
    ],
  ])('says %s', (error, over) => {
    expect(checkCampaignDraft({ ...draft, ...over }, LIMITS)).toBe(error);
  });
});
