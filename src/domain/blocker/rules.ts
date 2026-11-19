import { PRODUCT } from '../../config/product';
import { maskHasWeekday } from '../habits';
import type { EpochMs } from '../types';
import { occurrenceAt } from './schedule';
import type {
  BlockerConfig,
  BlockerLimit,
  BlockerSchedule,
  BlockerSelection,
  BlockerSession,
  NativeRule,
  RuleOwner,
} from './types';

const MS_PER_MIN = 60_000;
export const DEFAULT_SELECTION_ID = 'default';

export function selectionIsEmpty(selection: BlockerSelection | null | undefined): boolean {
  if (!selection) return true;
  return (
    selection.packages.length === 0 &&
    selection.appCount === 0 &&
    selection.categoryCount === 0 &&
    selection.domainCount === 0
  );
}

/** Number of items a selection restricts (apps + categories + web domains). */
export function selectionSize(selection: BlockerSelection | null | undefined): number {
  if (!selection) return 0;
  return Math.max(selection.packages.length, selection.appCount) + selection.categoryCount + selection.domainCount;
}

export function ruleId(owner: RuleOwner): string {
  switch (owner.kind) {
    case 'manual':
      return `manual:${owner.sessionId}`;
    case 'pomodoro':
      return `pomodoro:${owner.sessionId}${familySuffix(owner.selectionId)}`;
    case 'break':
      return `break:${owner.startedAt}${familySuffix(owner.selectionId)}`;
    case 'schedule':
      return `schedule:${owner.scheduleId}`;
    case 'limit':
      return `limit:${owner.limitId}`;
  }
}

/** The main list keeps the historical ids (`pomodoro:<session>`); other families add `@<family>`. */
function familySuffix(selectionId: string | undefined): string {
  return selectionId && selectionId !== DEFAULT_SELECTION_ID ? `@${selectionId}` : '';
}

function splitFamily(rest: string): { value: string; selectionId?: string } {
  const at = rest.lastIndexOf('@');
  return at > 0 ? { value: rest.slice(0, at), selectionId: rest.slice(at + 1) } : { value: rest };
}

/** Any of the rules a Pomodoro session owns (one per family that blocks during Pomodoro). */
export function isPomodoroRuleOf(id: string, sessionId: string): boolean {
  const owner = parseRuleId(id);
  return owner?.kind === 'pomodoro' && owner.sessionId === sessionId;
}

/** Families that block during Pomodoro focus and breaks. */
export function pomodoroFamilyIds(selections: ReadonlyMap<string, BlockerSelection>): string[] {
  return [...selections.values()].filter((selection) => selection.isFamily && selection.duringPomodoro).map((selection) => selection.id);
}

export function parseRuleId(id: string): RuleOwner | null {
  const separator = id.indexOf(':');
  if (separator < 0) return null;
  const kind = id.slice(0, separator);
  const rest = id.slice(separator + 1);
  if (!rest) return null;
  switch (kind) {
    case 'manual':
      return { kind, sessionId: rest };
    case 'pomodoro': {
      const { value, selectionId } = splitFamily(rest);
      return selectionId ? { kind, sessionId: value, selectionId } : { kind, sessionId: value };
    }
    case 'break': {
      const { value, selectionId } = splitFamily(rest);
      const startedAt = Number(value);
      if (!value || !Number.isFinite(startedAt)) return null;
      return selectionId ? { kind, startedAt, selectionId } : { kind, startedAt };
    }
    case 'schedule':
      return { kind, scheduleId: rest };
    case 'limit':
      return { kind, limitId: rest };
    default:
      return null;
  }
}

/** The Pomodoro state the blocker cares about (derived from the timer's own tables). */
export interface PomodoroBlockInput {
  sessionId: string;
  status: 'running' | 'paused';
  blockingRequested: boolean;
  /** When the current running stretch began (start, or last resume): stable across syncs. */
  startAt: EpochMs;
  /** Countdown deadline, or a capped end for a stopwatch (see `PRODUCT.blocker.stopwatchBlockCapMin`). */
  endAt: EpochMs;
}

export interface DesiredRulesInput {
  config: BlockerConfig;
  selections: ReadonlyMap<string, BlockerSelection>;
  manual: BlockerSession | null;
  pomodoro: PomodoroBlockInput | null;
  activeBreak: { startedAt: EpochMs; endAt: EpochMs } | null;
  schedules: readonly BlockerSchedule[];
  limits: readonly BlockerLimit[];
  now: EpochMs;
}

export type SkipReason = 'emptySelection' | 'expired';

export interface DesiredRules {
  rules: NativeRule[];
  skipped: { id: string; reason: SkipReason }[];
}

/**
 * Full desired set of native restrictions, one rule per owner. The native module receives the
 * whole set every time (idempotent): rules missing from it are released, and only those — a rule
 * never removes what another owner still requires, since the OS enforces their union.
 */
export function desiredRules(input: DesiredRulesInput): DesiredRules {
  const { config, selections, now } = input;
  const rules: NativeRule[] = [];
  const skipped: DesiredRules['skipped'] = [];
  if (!config.enabled) return { rules, skipped };

  const packagesOf = (selectionId: string) => [...(selections.get(selectionId)?.packages ?? [])];
  const usable = (id: string, selectionId: string) => {
    if (selectionIsEmpty(selections.get(selectionId))) {
      skipped.push({ id, reason: 'emptySelection' });
      return false;
    }
    return true;
  };
  const pushWindow = (owner: RuleOwner, selectionId: string, startAt: EpochMs, endAt: EpochMs) => {
    const id = ruleId(owner);
    if (endAt <= now) {
      skipped.push({ id, reason: 'expired' });
      return;
    }
    if (!usable(id, selectionId)) return;
    rules.push({ id, kind: 'window', selectionId, packages: packagesOf(selectionId), startAt, endAt });
  };

  if (input.manual && input.manual.status === 'active') {
    const session = input.manual;
    pushWindow({ kind: 'manual', sessionId: session.id }, session.selectionId, session.startedAt, session.plannedEndAt);
  }

  const pomodoro = input.pomodoro;
  const pomodoroFamilies = config.duringPomodoro ? pomodoroFamilyIds(selections) : [];
  if (pomodoro && pomodoro.blockingRequested && pomodoro.status === 'running') {
    for (const selectionId of pomodoroFamilies) {
      pushWindow({ kind: 'pomodoro', sessionId: pomodoro.sessionId, selectionId }, selectionId, pomodoro.startAt, pomodoro.endAt);
    }
  }

  if (config.duringBreaks && input.activeBreak) {
    const { startedAt, endAt } = input.activeBreak;
    for (const selectionId of pomodoroFamilies) pushWindow({ kind: 'break', startedAt, selectionId }, selectionId, startedAt, endAt);
  }

  if (config.schedulesEnabled) {
    for (const schedule of input.schedules) {
      if (!schedule.enabled) continue;
      const id = ruleId({ kind: 'schedule', scheduleId: schedule.id });
      if (!usable(id, schedule.selectionId)) continue;
      rules.push({
        id,
        kind: 'weekly',
        selectionId: schedule.selectionId,
        packages: packagesOf(schedule.selectionId),
        weekdays: ([1, 2, 3, 4, 5, 6, 7] as const).filter((day) => maskHasWeekday(schedule.weekdaysMask, day)),
        startMinute: schedule.startMinute,
        endMinute: schedule.endMinute,
        skipUntil: schedule.skipUntil !== null && schedule.skipUntil > now ? schedule.skipUntil : null,
      });
    }
  }

  for (const limit of input.limits) {
    if (!limit.enabled) continue;
    const id = ruleId({ kind: 'limit', limitId: limit.id });
    if (!usable(id, limit.selectionId)) continue;
    rules.push({
      id,
      kind: 'dailyLimit',
      selectionId: limit.selectionId,
      packages: packagesOf(limit.selectionId),
      limitMin: limit.limitMin,
      resetMinute: config.limitResetMinute,
      warnAtPercent: PRODUCT.blocker.limitWarnPercent,
    });
  }

  return { rules, skipped };
}

/**
 * Which rules require blocking at `now` — the same evaluation the native side performs, used for
 * predictions (status text, tests). Daily limits need measured usage: `limitReached` says which
 * ones are exhausted; without data they are never reported as blocking.
 */
export function rulesBlockingAt(
  rules: readonly NativeRule[],
  now: EpochMs,
  limitReached: ReadonlySet<string> = new Set(),
): NativeRule[] {
  return rules.filter((rule) => {
    switch (rule.kind) {
      case 'window':
        return rule.startAt <= now && now < rule.endAt;
      case 'weekly': {
        if (rule.skipUntil !== null && now < rule.skipUntil) return false;
        const weekdaysMask = rule.weekdays.reduce((mask, day) => mask | (1 << (day - 1)), 0);
        return occurrenceAt({ weekdaysMask, startMinute: rule.startMinute, endMinute: rule.endMinute }, now) !== null;
      }
      case 'dailyLimit':
        return limitReached.has(rule.id);
    }
  });
}

/** Selection ids restricted at `now`: the union over every blocking rule (overlaps are harmless). */
export function blockedSelectionsAt(
  rules: readonly NativeRule[],
  now: EpochMs,
  limitReached?: ReadonlySet<string>,
): Set<string> {
  return new Set(rulesBlockingAt(rules, now, limitReached).map((rule) => rule.selectionId));
}

/** Android: package names restricted at `now` (union, de-duplicated). */
export function blockedPackagesAt(
  rules: readonly NativeRule[],
  now: EpochMs,
  limitReached?: ReadonlySet<string>,
): Set<string> {
  const packages = new Set<string>();
  for (const rule of rulesBlockingAt(rules, now, limitReached)) for (const name of rule.packages) packages.add(name);
  return packages;
}

/** End instant of the Pomodoro-owned restriction: the countdown deadline, or a capped stopwatch. */
export function pomodoroBlockEnd(input: {
  mode: 'countdown' | 'stopwatch';
  deadline: EpochMs | null;
  resumedAt: EpochMs;
}): EpochMs {
  if (input.mode === 'countdown' && input.deadline !== null) return input.deadline;
  return input.resumedAt + PRODUCT.blocker.stopwatchBlockCapMin * MS_PER_MIN;
}
