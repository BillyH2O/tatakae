import { addDays, monthRange, toLocalDate, weekStart } from '../time/localDate';
import { splitIntervalsByLocalDay } from '../time/splitByDay';
import type { EpochMs, LocalDate } from '../types';

/**
 * One stretch of enforced blocking: a manual blocker session, or the focus of a Pomodoro session
 * whose restriction the native module confirmed. "Distraction-free time" in the UI means exactly
 * this — not measured device usage, and not every declared focus minute.
 */
export interface BlockEntry {
  id: string;
  source: 'manual' | 'pomodoro';
  startedAt: EpochMs;
  /** For an active entry, pass `now`. */
  endedAt: EpochMs;
  /** Pomodoro: focused seconds (pauses excluded). Manual: null = `endedAt - startedAt`. */
  durationSec: number | null;
  outcome: 'completed' | 'ended_early' | 'active';
}

export interface BlockerStats {
  todaySec: number;
  weekSec: number;
  monthSec: number;
  totalSec: number;
  completedCount: number;
  endedEarlyCount: number;
  averageCompletedSec: number;
  longestCompletedSec: number;
  /** Consecutive days, ending today (or yesterday when today has none yet), with a completed block. */
  streakDays: number;
}

function entrySec(entry: BlockEntry): number {
  const wall = Math.max(0, Math.floor((entry.endedAt - entry.startedAt) / 1000));
  return entry.durationSec === null ? wall : Math.min(wall, Math.max(0, entry.durationSec));
}

/** Seconds per local day (split at midnight; a Pomodoro is scaled to its focused share). */
export function blockSecondsByDay(entries: readonly BlockEntry[]): Map<LocalDate, number> {
  const byDay = new Map<LocalDate, number>();
  for (const entry of entries) {
    if (entry.endedAt <= entry.startedAt) continue;
    const wall = (entry.endedAt - entry.startedAt) / 1000;
    const scale = wall > 0 ? entrySec(entry) / wall : 0;
    for (const day of splitIntervalsByLocalDay([{ start: entry.startedAt, end: entry.endedAt }])) {
      byDay.set(day.localDate, (byDay.get(day.localDate) ?? 0) + Math.floor(day.focusedSec * scale));
    }
  }
  return byDay;
}

/** Blocked seconds of the days in [from, to]. */
export function blockedSecBetween(byDay: ReadonlyMap<LocalDate, number>, from: LocalDate, to: LocalDate): number {
  let total = 0;
  for (const [day, sec] of byDay) if (day >= from && day <= to) total += sec;
  return total;
}

export function blockerStats(entries: readonly BlockEntry[], today: LocalDate): BlockerStats {
  const byDay = blockSecondsByDay(entries);
  const completed = entries.filter((entry) => entry.outcome === 'completed');
  const completedSecs = completed.map(entrySec);
  const month = monthRange(today);

  const completedDays = new Set<LocalDate>();
  for (const entry of completed) {
    for (const day of splitIntervalsByLocalDay([{ start: entry.startedAt, end: entry.endedAt }])) {
      completedDays.add(day.localDate);
    }
  }
  let cursor = completedDays.has(today) ? today : addDays(today, -1);
  let streakDays = 0;
  while (completedDays.has(cursor)) {
    streakDays += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    todaySec: byDay.get(today) ?? 0,
    weekSec: blockedSecBetween(byDay, weekStart(today), today),
    monthSec: blockedSecBetween(byDay, month.from, today),
    totalSec: [...byDay.values()].reduce((sum, sec) => sum + sec, 0),
    completedCount: completed.length,
    endedEarlyCount: entries.filter((entry) => entry.outcome === 'ended_early').length,
    averageCompletedSec: completedSecs.length
      ? Math.round(completedSecs.reduce((sum, sec) => sum + sec, 0) / completedSecs.length)
      : 0,
    longestCompletedSec: completedSecs.reduce((max, sec) => Math.max(max, sec), 0),
    streakDays,
  };
}

/** Completed blocks per local day of their start (ended-early and active blocks are left out). */
export function completedBlocksByDay(entries: readonly BlockEntry[]): Map<LocalDate, number> {
  const byDay = new Map<LocalDate, number>();
  for (const entry of entries) {
    if (entry.outcome !== 'completed') continue;
    const day = toLocalDate(entry.startedAt);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return byDay;
}

/** Blocked seconds of the days in [from, to] for each source. */
export function blockedSecBySource(
  entries: readonly BlockEntry[],
  from: LocalDate,
  to: LocalDate,
): Record<BlockEntry['source'], number> {
  const of = (source: BlockEntry['source']) =>
    blockedSecBetween(blockSecondsByDay(entries.filter((entry) => entry.source === source)), from, to);
  return { manual: of('manual'), pomodoro: of('pomodoro') };
}
