import { PRODUCT } from '../../config/product';
import { addDays, localInstant, startOfNextLocalDay, toLocalDate } from '../time/localDate';
import type { EpochMs } from '../types';

const MS_PER_MIN = 60_000;

export type DurationChoice =
  | { kind: 'preset'; minutes: number }
  | { kind: 'endOfDay' }
  | { kind: 'custom'; hours: number; minutes: number }
  /** The seal's lock: sealed until opened again, no countdown. */
  | { kind: 'untilOpened' };

export type DurationError = 'tooShort' | 'tooLong' | 'invalid';

/**
 * True for a seal locked "until opened": no timed choice may last longer than `maxDurationMin`,
 * so a longer planned span can only be the safety horizon of an open-ended seal.
 */
export function isOpenEnded(session: { startedAt: EpochMs; plannedEndAt: EpochMs }): boolean {
  return session.plannedEndAt - session.startedAt > PRODUCT.blocker.maxDurationMin * MS_PER_MIN;
}

/** Planned end of a manual blocking session, or the reason it cannot start. */
export function plannedEndAt(
  choice: DurationChoice,
  now: EpochMs,
): { ok: true; endAt: EpochMs } | { ok: false; error: DurationError } {
  // Open-ended: the planned end is only a safety net for a seal never opened again.
  if (choice.kind === 'untilOpened') return { ok: true, endAt: now + PRODUCT.blocker.untilOpenedHorizonMin * MS_PER_MIN };
  let endAt: EpochMs;
  if (choice.kind === 'endOfDay') {
    endAt = startOfNextLocalDay(toLocalDate(now));
  } else {
    const minutes = choice.kind === 'preset' ? choice.minutes : choice.hours * 60 + choice.minutes;
    const parts = choice.kind === 'custom' ? [choice.hours, choice.minutes] : [choice.minutes];
    if (!parts.every((part) => Number.isInteger(part) && part >= 0)) return { ok: false, error: 'invalid' };
    if (choice.kind === 'custom' && choice.minutes > 59) return { ok: false, error: 'invalid' };
    endAt = now + minutes * MS_PER_MIN;
  }
  const lengthMin = (endAt - now) / MS_PER_MIN;
  if (lengthMin < PRODUCT.blocker.minDurationMin) return { ok: false, error: 'tooShort' };
  if (lengthMin > PRODUCT.blocker.maxDurationMin) return { ok: false, error: 'tooLong' };
  return { ok: true, endAt };
}

/** Start of the current daily-allowance window (the latest reset instant at or before `now`). */
export function limitWindowStart(now: EpochMs, resetMinute: number): EpochMs {
  const today = toLocalDate(now);
  const todayReset = localInstant(today, Math.floor(resetMinute / 60), resetMinute % 60);
  if (todayReset <= now) return todayReset;
  return localInstant(addDays(today, -1), Math.floor(resetMinute / 60), resetMinute % 60);
}

/** Next reset instant strictly after `now`. */
export function nextLimitReset(now: EpochMs, resetMinute: number): EpochMs {
  const today = toLocalDate(now);
  const todayReset = localInstant(today, Math.floor(resetMinute / 60), resetMinute % 60);
  if (todayReset > now) return todayReset;
  return localInstant(addDays(today, 1), Math.floor(resetMinute / 60), resetMinute % 60);
}

export type LimitState = 'ok' | 'warning' | 'reached';

export interface LimitProgress {
  usedSec: number;
  limitSec: number;
  remainingSec: number;
  /** 0..1, capped. */
  ratio: number;
  state: LimitState;
}

/** Consumption of one daily allowance from measured usage (never estimated). */
export function limitProgress(usedMs: number, limitMin: number, warnAtPercent: number): LimitProgress {
  const usedSec = Math.max(0, Math.floor(usedMs / 1000));
  const limitSec = limitMin * 60;
  const remainingSec = Math.max(0, limitSec - usedSec);
  const ratio = limitSec > 0 ? Math.min(1, usedSec / limitSec) : 1;
  let state: LimitState = 'ok';
  if (usedSec >= limitSec) state = 'reached';
  else if (usedSec * 100 >= limitSec * warnAtPercent) state = 'warning';
  return { usedSec, limitSec, remainingSec, ratio, state };
}

export function validateLimitMinutes(minutes: number): boolean {
  return (
    Number.isInteger(minutes) && minutes >= PRODUCT.blocker.minLimitMin && minutes <= PRODUCT.blocker.maxLimitMin
  );
}
