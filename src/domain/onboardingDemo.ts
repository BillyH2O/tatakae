import { PRODUCT } from '../config/product';
import type { CampaignCellState } from './campaigns';
import type { CategoryStat } from './categoryStats';
import { findSkillTreeTemplate } from './skillTreeTemplates';
import type { LocalDate, WhyStep } from './types';

/**
 * Data for the feature demos at the start of onboarding. Illustration only: nothing here is saved
 * or counted, it just drives the real components with believable values.
 */

/** Checks the first open quest; once every one is checked, opens them all again. */
export function nextDemoChecks(done: readonly boolean[]): boolean[] {
  const open = done.indexOf(false);
  if (open === -1) return done.map(() => false);
  return done.map((value, index) => value || index === open);
}

export interface FocusDemoTiming {
  sessionMin: number;
  /** Real time the whole countdown takes on screen. */
  runMs: number;
  /** Pause on the finished dial before the next run. */
  holdMs: number;
}

export interface FocusDemoFrame {
  /** 0..1 share of the session already focused. */
  progress: number;
  secondsLeft: number;
  done: boolean;
}

/** A countdown played fast: the session runs out in `runMs`, then holds before starting again. */
export function focusDemoAt(elapsedMs: number, { sessionMin, runMs, holdMs }: FocusDemoTiming): FocusDemoFrame {
  const cycle = runMs + holdMs;
  const t = ((elapsedMs % cycle) + cycle) % cycle;
  const progress = Math.min(1, t / runMs);
  return {
    progress,
    secondsLeft: Math.round(sessionMin * 60 * (1 - progress)),
    done: t >= runMs,
  };
}

/** Levels per fixed category: where the radar starts (the dashed outline) and where it grows to. */
const RADAR_LEVELS: Readonly<Record<string, { from: number; to: number }>> = {
  health: { from: 4, to: 7 },
  learning: { from: 5, to: 9 },
  work: { from: 4, to: 6 },
  relationships: { from: 3, to: 4 },
  creativity: { from: 3, to: 5 },
  mind: { from: 3, to: 6 },
  finances: { from: 2, to: 3 },
  home: { from: 3, to: 4 },
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** The character stats at `t` (0..1) of the growth, one per fixed category. */
export function radarDemoStats(t: number): CategoryStat[] {
  const eased = easeOut(Math.min(1, Math.max(0, t)));
  return PRODUCT.categories.fixed.map((category) => {
    const { from, to } = RADAR_LEVELS[category.id] ?? { from: 1, to: 1 };
    const level = from + (to - from) * eased;
    return {
      categoryId: category.id,
      name: category.name,
      icon: category.icon,
      color: category.color,
      stat: category.stat,
      xp: 0,
      level,
      progress: level - Math.floor(level),
      xpToNext: 0,
      previousLevel: from,
    };
  });
}

// --- Skill tree ----------------------------------------------------------------------------------

export const SKILL_DEMO_TEMPLATE_ID = 'run-10k';
const SKILL_DEMO_STEP_COUNT = 4;

/** The first steps of a ready-made tree, as roadmap steps; `done` gives each step's check. */
export function skillDemoSteps(done: readonly boolean[]): WhyStep[] {
  const template = findSkillTreeTemplate(SKILL_DEMO_TEMPLATE_ID);
  const steps = template?.steps.slice(0, SKILL_DEMO_STEP_COUNT) ?? [];
  return steps.map((step, index) => ({
    id: `demo-step-${index}`,
    objectiveId: `demo-${SKILL_DEMO_TEMPLATE_ID}`,
    title: step.title,
    icon: step.icon,
    detail: step.detail,
    done: done[index] ?? false,
    sortOrder: index,
    resources: [],
    subtasks: [],
  }));
}

export function skillDemoStepCount(): number {
  return Math.min(SKILL_DEMO_STEP_COUNT, findSkillTreeTemplate(SKILL_DEMO_TEMPLATE_ID)?.steps.length ?? 0);
}

// --- Winter Arc -----------------------------------------------------------------------------------

/** Fixed calendar for the Winter Arc demo, so nothing reads the clock. */
export const DEMO_CAMPAIGN_START = '2026-12-01' as LocalDate;
export const WINTER_ARC_DAYS = 66;
/** The day the demo stops on, as "today". */
export const WINTER_ARC_TODAY = 21;
/** Days of the run that were only partly won, or missed; the eight days up to today are a streak. */
const PARTIAL_DAYS: ReadonlySet<number> = new Set([6, 13]);
const MISSED_DAYS: ReadonlySet<number> = new Set([10]);

/** Steps of one run: the days go by one per step up to today, then today's quests get checked one per step. */
export function winterArcStepCount(questCount: number): number {
  return WINTER_ARC_TODAY + Math.max(0, questCount);
}

export interface WinterArcFrame {
  dayNumber: number;
  /** One state per day of the campaign; today reads `complete` once every quest of the day is done. */
  states: CampaignCellState[];
  /** Today's quests, in order. */
  todayDone: boolean[];
}

/**
 * The run at `step`. `overrides[i]`, when set, replaces the auto-played check of quest `i` (the
 * player tapped it).
 */
export function winterArcDemo(
  step: number,
  questCount: number,
  overrides: readonly (boolean | null | undefined)[] = [],
): WinterArcFrame {
  const s = Math.max(0, Math.min(winterArcStepCount(questCount) - 1, Math.floor(step)));
  const dayNumber = Math.min(WINTER_ARC_TODAY, s + 1);
  const checked = s - (WINTER_ARC_TODAY - 1);
  const todayDone = Array.from({ length: questCount }, (_, index) => overrides[index] ?? index < checked);
  const todayComplete = questCount > 0 && todayDone.every(Boolean);
  const states = Array.from({ length: WINTER_ARC_DAYS }, (_, index): CampaignCellState => {
    const day = index + 1;
    if (day > dayNumber) return 'future';
    if (day === dayNumber) return todayComplete ? 'complete' : 'today';
    if (MISSED_DAYS.has(day)) return 'missed';
    return PARTIAL_DAYS.has(day) ? 'partial' : 'complete';
  });
  return { dayNumber, states, todayDone };
}

export interface WinterArcStats {
  /** Days won in a row, up to today once it is won (or yesterday while it is open). */
  streak: number;
  /** Share of the days so far that were won, in percent. */
  ratePercent: number;
}

export function winterArcStats(states: readonly CampaignCellState[]): WinterArcStats {
  const counted = states.filter((state) => state === 'complete' || state === 'partial' || state === 'missed');
  const won = counted.filter((state) => state === 'complete').length;
  let at = states.length - 1;
  while (at >= 0 && (states[at] === 'future' || states[at] === 'notJoined' || states[at] === 'today')) at -= 1;
  let streak = 0;
  while (at >= 0 && states[at] === 'complete') {
    streak += 1;
    at -= 1;
  }
  return { streak, ratePercent: counted.length === 0 ? 0 : Math.round((won / counted.length) * 100) };
}
