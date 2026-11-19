import type { BlockEntry } from '../blocker/stats';
import { EMPTY_JOURNAL_DRAFT } from '../journal';
import {
  type ActivityFacts,
  checkEventQuestDraft,
  type EventQuestDraft,
  measureQuest,
  parseEventQuests,
  questProgress,
  questSourceKey,
  weekWindow,
  windowDays,
} from '../questBoard';
import { asLocalDate as d, localInstant } from '../time/localDate';
import type { JournalDay } from '../types';

const MIN = 60_000;
const DAY = 86_400_000;
const OPTIONS = { minSessionSec: 300 };
const LIMITS = { maxXp: 500, maxTarget: 10_000, maxTitleLength: 60, maxDescriptionLength: 200, maxDays: 31 };

// Week of Monday 2026-10-19 → Sunday 2026-10-25.
const { window: WEEK } = weekWindow(d('2026-10-22'));
const at = (date: string, hour = 10, minute = 0) => localInstant(d(date), hour, minute);

const facts = (over: Partial<ActivityFacts> = {}): ActivityFacts => ({
  timerSessions: [],
  blockEntries: [],
  habitChecks: [],
  journalDays: [],
  whyReadOn: null,
  streakByDay: new Map(),
  ...over,
});

const completeDay = (date: string, createdAt: number): JournalDay => ({
  ...EMPTY_JOURNAL_DRAFT,
  mood: 'good',
  energy: 50,
  mainTheme: 'gratitude',
  ideas: 'a',
  wentWell: 'b',
  wentBadly: 'c',
  toImprove: 'd',
  localDate: d(date),
  createdAt,
  updatedAt: createdAt,
});

const block = (over: Partial<BlockEntry>): BlockEntry => ({
  id: 'b',
  source: 'manual',
  startedAt: at('2026-10-20'),
  endedAt: at('2026-10-20') + 30 * MIN,
  durationSec: null,
  outcome: 'completed',
  ...over,
});

describe('weekWindow', () => {
  it('spans Monday 00:00 to the next Monday 00:00', () => {
    const { weekStart, window } = weekWindow(d('2026-10-25'));
    expect(weekStart).toBe('2026-10-19');
    expect(window).toEqual({ start: localInstant(d('2026-10-19'), 0, 0), end: localInstant(d('2026-10-26'), 0, 0) });
    expect(windowDays(window)).toHaveLength(7);
  });
});

describe('measureQuest', () => {
  it('counts timer sessions of at least the minimum, inside the window only', () => {
    const f = facts({
      timerSessions: [
        { startedAt: at('2026-10-20'), focusedSec: 25 * 60 },
        { startedAt: at('2026-10-21'), focusedSec: 4 * 60 }, // too short to be "a session"
        { startedAt: at('2026-10-12'), focusedSec: 60 * 60 }, // last week
      ],
    });
    expect(measureQuest('focus_sessions', f, WEEK, OPTIONS)).toBe(1);
    expect(measureQuest('focus_minutes', f, WEEK, OPTIONS)).toBe(29);
  });

  it('counts completed blocks, and blocked minutes clipped to the window', () => {
    const f = facts({
      blockEntries: [
        block({}),
        block({ id: 'early', outcome: 'ended_early', startedAt: at('2026-10-21'), endedAt: at('2026-10-21') + 10 * MIN }),
        block({ id: 'live', outcome: 'active' }),
        // Started Sunday 23:30 last week: only the 20 minutes after midnight are this week's.
        block({ id: 'edge', startedAt: at('2026-10-18', 23, 40), endedAt: at('2026-10-19', 0, 20) }),
      ],
    });
    expect(measureQuest('blocker_sessions', f, WEEK, OPTIONS)).toBe(1);
    expect(measureQuest('blocker_minutes', f, WEEK, OPTIONS)).toBe(30 + 10 + 20);
  });

  it('counts habit checks made on their own day only', () => {
    const f = facts({
      habitChecks: [
        { localDate: d('2026-10-20'), completedAt: at('2026-10-20', 21) },
        { localDate: d('2026-10-19'), completedAt: at('2026-10-21') }, // ticked two days late
      ],
    });
    expect(measureQuest('habit_checks', f, WEEK, OPTIONS)).toBe(1);
  });

  it('counts complete journal days started on their own day', () => {
    const f = facts({
      journalDays: [
        completeDay('2026-10-20', at('2026-10-20', 22)),
        completeDay('2026-10-19', at('2026-10-21')), // written afterwards
        { ...completeDay('2026-10-21', at('2026-10-21', 22)), toImprove: '' }, // incomplete
      ],
    });
    expect(measureQuest('journal_days', f, WEEK, OPTIONS)).toBe(1);
  });

  it('takes the best streak reached during the window, and a why read this week', () => {
    const streakByDay = new Map([
      [d('2026-10-18'), 9], // before the window
      [d('2026-10-20'), 2],
      [d('2026-10-21'), 3],
      [d('2026-10-22'), 0],
    ]);
    expect(measureQuest('streak_days', facts({ streakByDay }), WEEK, OPTIONS)).toBe(3);
    expect(measureQuest('why_reads', facts({ whyReadOn: d('2026-10-22') }), WEEK, OPTIONS)).toBe(1);
    expect(measureQuest('why_reads', facts({ whyReadOn: d('2026-10-18') }), WEEK, OPTIONS)).toBe(0);
  });
});

describe('questProgress', () => {
  const base = { target: 3, claimed: false, window: WEEK, now: at('2026-10-22') };

  it('caps the value and moves from in progress to ready to claimed', () => {
    expect(questProgress({ ...base, measured: 1 })).toEqual({ value: 1, target: 3, status: 'in_progress' });
    expect(questProgress({ ...base, measured: 7 })).toEqual({ value: 3, target: 3, status: 'ready' });
    expect(questProgress({ ...base, measured: 7, claimed: true }).status).toBe('claimed');
  });

  it('is upcoming before its window and expired after it', () => {
    expect(questProgress({ ...base, measured: 3, now: WEEK.start - 1 }).status).toBe('upcoming');
    expect(questProgress({ ...base, measured: 3, now: WEEK.end }).status).toBe('expired');
  });
});

describe('questSourceKey', () => {
  it('builds one key per weekly quest and week, per event quest, per journal day', () => {
    expect(questSourceKey.weekly(d('2026-10-19'), 'streak')).toBe('weekly:2026-10-19:streak');
    expect(questSourceKey.event('q1')).toBe('event:q1');
    expect(questSourceKey.journalDay(d('2026-10-22'))).toBe('journal:2026-10-22');
  });
});

describe('parseEventQuests', () => {
  const quest = (over: Record<string, unknown> = {}) => ({
    id: 'q1',
    title: ' Halloween focus ',
    description: '',
    metric: 'focus_minutes',
    target: 120,
    xp: 50,
    startsAt: at('2026-10-20'),
    endsAt: at('2026-10-20') + 3 * DAY,
    ...over,
  });

  it('keeps valid quests, soonest end first, and drops the rest', () => {
    const parsed = parseEventQuests(
      {
        quests: [
          quest({ id: 'late', endsAt: at('2026-10-20') + 5 * DAY }),
          quest(),
          quest({ id: 'future-metric', metric: 'steps' }),
          quest({ id: 'greedy', xp: 9_999 }),
          quest({ id: 'backwards', endsAt: at('2026-10-19') }),
          quest({ id: 'forever', endsAt: at('2026-10-20') + 40 * DAY }),
          'garbage',
        ],
      },
      LIMITS,
    );
    expect(parsed.map((q) => q.id)).toEqual(['q1', 'late']);
    expect(parsed[0]?.title).toBe('Halloween focus');
  });

  it('returns nothing for a malformed payload', () => {
    expect(parseEventQuests(null, LIMITS)).toEqual([]);
    expect(parseEventQuests({ quests: 'no' }, LIMITS)).toEqual([]);
  });
});

describe('checkEventQuestDraft', () => {
  const draft = (over: Partial<EventQuestDraft> = {}): EventQuestDraft => ({
    title: 'Weekend sprint',
    description: '',
    metric: 'focus_sessions',
    target: 3,
    xp: 40,
    startsAt: at('2026-10-24'),
    endsAt: at('2026-10-26'),
    ...over,
  });

  it('accepts a sound draft and names the first problem otherwise', () => {
    expect(checkEventQuestDraft(draft(), LIMITS)).toBeNull();
    expect(checkEventQuestDraft(draft({ title: '  ' }), LIMITS)).toBe('titleEmpty');
    expect(checkEventQuestDraft(draft({ target: 0 }), LIMITS)).toBe('target');
    expect(checkEventQuestDraft(draft({ xp: 501 }), LIMITS)).toBe('xp');
    expect(checkEventQuestDraft(draft({ endsAt: at('2026-10-24') }), LIMITS)).toBe('window');
    expect(checkEventQuestDraft(draft({ endsAt: at('2026-10-24') + 32 * DAY }), LIMITS)).toBe('tooLong');
  });
});
