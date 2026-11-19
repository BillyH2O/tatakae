import {
  blockedPackagesAt,
  blockedSelectionsAt,
  DEFAULT_SELECTION_ID,
  desiredRules,
  type DesiredRulesInput,
  isPomodoroRuleOf,
  parseRuleId,
  pomodoroBlockEnd,
  ruleId,
  rulesBlockingAt,
} from '../rules';
import type { BlockerConfig, BlockerSchedule, BlockerSelection } from '../types';

const at = (y: number, m: number, day: number, h: number, min = 0) => new Date(y, m - 1, day, h, min).getTime();
const MIN = 60_000;
const NOW = at(2026, 10, 22, 10, 0);

const config: BlockerConfig = {
  enabled: true,
  onboardingDone: true,
  defaultDurationMin: 60,
  duringPomodoro: true,
  duringBreaks: false,
  schedulesEnabled: true,
  limitResetMinute: 0,
  notifications: { sessionStart: false, sessionEnd: true, limitWarnings: true, upcomingSchedule: true },
};

const selection = (id: string, packages: string[], family: Partial<BlockerSelection> = {}): BlockerSelection => ({
  id,
  name: id,
  packages,
  appCount: packages.length,
  categoryCount: 0,
  domainCount: 0,
  isFamily: false,
  duringPomodoro: false,
  icon: null,
  updatedAt: 0,
  ...family,
});

const schedule: BlockerSchedule = {
  id: 'work',
  name: 'Work',
  weekdaysMask: 127,
  startMinute: 9 * 60,
  endMinute: 12 * 60,
  selectionId: 'social',
  enabled: true,
  skipUntil: null,
};

function input(partial: Partial<DesiredRulesInput> = {}): DesiredRulesInput {
  return {
    config,
    selections: new Map([
      [DEFAULT_SELECTION_ID, selection(DEFAULT_SELECTION_ID, ['com.video', 'com.social'], { isFamily: true, duringPomodoro: true })],
      ['social', selection('social', ['com.social', 'com.chat'])],
    ]),
    manual: null,
    pomodoro: null,
    activeBreak: null,
    schedules: [],
    limits: [],
    now: NOW,
    ...partial,
  };
}

const manual = {
  id: 'm1',
  selectionId: DEFAULT_SELECTION_ID,
  status: 'active' as const,
  startedAt: NOW,
  plannedEndAt: NOW + 30 * MIN,
  endedAt: null,
  appCount: 2,
  nativeConfirmed: false,
  failureDetail: null,
};

describe('desired native rules', () => {
  it('releases everything when the App Blocker is disabled', () => {
    const result = desiredRules(input({ config: { ...config, enabled: false }, manual, schedules: [schedule] }));
    expect(result.rules).toEqual([]);
  });

  it('creates one rule per owner: manual, Pomodoro, schedule, limit', () => {
    const result = desiredRules(
      input({
        manual,
        pomodoro: { sessionId: 'p1', status: 'running', blockingRequested: true, startAt: NOW, endAt: NOW + 25 * MIN },
        schedules: [schedule],
        limits: [{ id: 'l1', selectionId: 'social', limitMin: 30, enabled: true }],
      }),
    );
    expect(result.rules.map((rule) => rule.id)).toEqual(['manual:m1', 'pomodoro:p1', 'schedule:work', 'limit:l1']);
    expect(result.rules[0]).toMatchObject({ kind: 'window', startAt: NOW, endAt: NOW + 30 * MIN, packages: ['com.video', 'com.social'] });
    expect(result.rules[2]).toMatchObject({ kind: 'weekly', weekdays: [1, 2, 3, 4, 5, 6, 7], startMinute: 540, endMinute: 720 });
    expect(result.rules[3]).toMatchObject({ kind: 'dailyLimit', limitMin: 30, resetMinute: 0, warnAtPercent: 80 });
  });

  it('Pomodoro: only while running, requested, and enabled for focus', () => {
    const running = { sessionId: 'p1', status: 'running' as const, blockingRequested: true, startAt: NOW, endAt: NOW + MIN };
    expect(desiredRules(input({ pomodoro: running })).rules).toHaveLength(1);
    expect(desiredRules(input({ pomodoro: { ...running, status: 'paused' } })).rules).toHaveLength(0);
    expect(desiredRules(input({ pomodoro: { ...running, blockingRequested: false } })).rules).toHaveLength(0);
    expect(desiredRules(input({ pomodoro: running, config: { ...config, duringPomodoro: false } })).rules).toHaveLength(0);
  });

  it('Pomodoro: one rule per family switched on for it, the main list keeping its id', () => {
    const running = { sessionId: 'p1', status: 'running' as const, blockingRequested: true, startAt: NOW, endAt: NOW + MIN };
    const selections = new Map([
      [DEFAULT_SELECTION_ID, selection(DEFAULT_SELECTION_ID, ['com.video'], { isFamily: true, duringPomodoro: false })],
      ['social', selection('social', ['com.chat'], { isFamily: true, duringPomodoro: true })],
      ['games', selection('games', ['com.game'], { isFamily: true, duringPomodoro: true })],
      ['retired', selection('retired', ['com.old'], { isFamily: false, duringPomodoro: true })],
    ]);
    const rules = desiredRules(input({ selections, pomodoro: running })).rules;
    expect(rules.map((rule) => [rule.id, rule.selectionId])).toEqual([
      ['pomodoro:p1@social', 'social'],
      ['pomodoro:p1@games', 'games'],
    ]);
    expect(rules.every((rule) => isPomodoroRuleOf(rule.id, 'p1'))).toBe(true);
    expect(isPomodoroRuleOf('pomodoro:p1', 'p1')).toBe(true);
    expect(isPomodoroRuleOf('pomodoro:p2@social', 'p1')).toBe(false);
    const breaks = desiredRules(
      input({ selections, activeBreak: { startedAt: NOW, endAt: NOW + MIN }, config: { ...config, duringBreaks: true } }),
    ).rules;
    expect(breaks.map((rule) => rule.id)).toEqual([`break:${NOW}@social`, `break:${NOW}@games`]);
  });

  it('breaks are blocked only when configured', () => {
    const activeBreak = { startedAt: NOW, endAt: NOW + 5 * MIN };
    expect(desiredRules(input({ activeBreak })).rules).toHaveLength(0);
    const rules = desiredRules(input({ activeBreak, config: { ...config, duringBreaks: true } })).rules;
    expect(rules.map((rule) => rule.id)).toEqual([`break:${NOW}`]);
  });

  it('skips expired windows, disabled schedules and empty selections', () => {
    const result = desiredRules(
      input({
        manual: { ...manual, plannedEndAt: NOW },
        schedules: [{ ...schedule, enabled: false }, { ...schedule, id: 'empty', selectionId: 'missing' }],
      }),
    );
    expect(result.rules).toEqual([]);
    expect(result.skipped).toEqual([
      { id: 'manual:m1', reason: 'expired' },
      { id: 'schedule:empty', reason: 'emptySelection' },
    ]);
  });

  it('ignores schedules while scheduled blocking is off', () => {
    expect(desiredRules(input({ schedules: [schedule], config: { ...config, schedulesEnabled: false } })).rules).toEqual([]);
  });
});

describe('overlapping rules', () => {
  const rules = desiredRules(input({ manual, schedules: [schedule] })).rules;

  it('blocks the union while both apply', () => {
    expect([...blockedPackagesAt(rules, NOW + 10 * MIN)].sort()).toEqual(['com.chat', 'com.social', 'com.video']);
    expect(blockedSelectionsAt(rules, NOW + 10 * MIN)).toEqual(new Set([DEFAULT_SELECTION_ID, 'social']));
  });

  it('ending the manual session keeps the schedule’s restriction', () => {
    const afterManual = NOW + 31 * MIN;
    expect(rulesBlockingAt(rules, afterManual).map((rule) => rule.id)).toEqual(['schedule:work']);
    expect([...blockedPackagesAt(rules, afterManual)].sort()).toEqual(['com.chat', 'com.social']);
  });

  it('a daily limit blocks only once its allowance is reported exhausted', () => {
    const withLimit = desiredRules(input({ limits: [{ id: 'l1', selectionId: 'social', limitMin: 30, enabled: true }] })).rules;
    expect(rulesBlockingAt(withLimit, NOW)).toEqual([]);
    expect(rulesBlockingAt(withLimit, NOW, new Set(['limit:l1'])).map((rule) => rule.id)).toEqual(['limit:l1']);
  });
});

describe('rule ids', () => {
  it('round-trips every owner', () => {
    for (const owner of [
      { kind: 'manual', sessionId: 'a:b' },
      { kind: 'pomodoro', sessionId: 'p' },
      { kind: 'pomodoro', sessionId: 'p', selectionId: 'social' },
      { kind: 'break', startedAt: 123 },
      { kind: 'break', startedAt: 123, selectionId: 'social' },
      { kind: 'schedule', scheduleId: 's' },
      { kind: 'limit', limitId: 'l' },
    ] as const) {
      expect(parseRuleId(ruleId(owner))).toEqual(owner);
    }
    expect(parseRuleId('nope')).toBeNull();
    expect(parseRuleId('break:x')).toBeNull();
  });

  it('caps a stopwatch restriction so it never stays on forever', () => {
    expect(pomodoroBlockEnd({ mode: 'countdown', deadline: NOW + MIN, resumedAt: NOW })).toBe(NOW + MIN);
    expect(pomodoroBlockEnd({ mode: 'stopwatch', deadline: null, resumedAt: NOW })).toBe(NOW + 240 * MIN);
  });
});
