import { PRODUCT } from '../config/product';

/** How progress is measured for a quest. Existing rows stay yes/no. */
export const TRACKING_METHODS = ['counter', 'duration', 'yes_no', 'custom', 'levels', 'checklist'] as const;
export type TrackingMethod = (typeof TRACKING_METHODS)[number];

export interface Tracking {
  method: TrackingMethod;
  /** Goal for one completion. Yes/no is always 1. Checklist uses the item count. */
  target: number;
  /** Unit label: required for custom, optional for counter (min, ml, pages…). Empty for every other method. */
  unit: string;
  /** Checklist labels. Empty for every other method. Blank entries are unnamed tasks. */
  items: readonly string[];
}

const METHODS: readonly string[] = TRACKING_METHODS;
/** Marks a checklist progress value as a bit mask (one bit per task) instead of a plain count. */
const CHECKLIST_TAG = 0x40000000;

export function isTrackingMethod(value: string): value is TrackingMethod {
  return METHODS.includes(value);
}

export function defaultTrackingTarget(method: TrackingMethod): number {
  return PRODUCT.quests.trackingDefaults[method];
}

export function trackingTargetCap(method: TrackingMethod): number {
  if (method === 'levels') return PRODUCT.quests.maxLevelSteps;
  if (method === 'checklist') return PRODUCT.quests.maxChecklistItems;
  return PRODUCT.quests.maxTrackingTarget;
}

/** Value stored in `tracking_unit`. Checklist labels live there as JSON. */
/** Methods whose goal carries a unit label. */
export function trackingHasUnit(method: TrackingMethod): boolean {
  return method === 'counter' || method === 'custom';
}

export function storedTrackingUnit(tracking: Tracking): string {
  return tracking.method === 'checklist' ? JSON.stringify(tracking.items) : tracking.unit;
}

function clipLabel(value: string): string {
  return value.trim().slice(0, PRODUCT.quests.maxTrackingUnitLength);
}

function parseChecklistUnit(unit: string | null | undefined): string[] | null {
  if (!unit || !unit.startsWith('[')) return null;
  try {
    const parsed = JSON.parse(unit) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every((item) => typeof item === 'string')) return null;
    return parsed.map((item) => clipLabel(item)).slice(0, PRODUCT.quests.maxChecklistItems);
  } catch {
    return null;
  }
}

function resolveChecklistItems(input: {
  target?: number | null;
  unit?: string | null;
  items?: readonly string[] | null;
}): string[] {
  const max = PRODUCT.quests.maxChecklistItems;
  if (input.items && input.items.length > 0) {
    const named = input.items.map(clipLabel).filter((item) => item.length > 0).slice(0, max);
    if (named.length > 0) return named;
  }
  const parsed = parseChecklistUnit(input.unit);
  if (parsed && parsed.length > 0) return parsed;
  const fallback = Math.min(max, defaultTrackingTarget('checklist'));
  const raw = input.target;
  const count = typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= max ? raw : fallback;
  return Array.from({ length: count }, () => '');
}

function boundedTarget(method: TrackingMethod, raw: number | null | undefined): number {
  const cap = trackingTargetCap(method);
  const fallback = Math.min(cap, defaultTrackingTarget(method));
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1) return fallback;
  return Math.min(cap, raw);
}

/** A missing or out-of-range choice falls back to yes/no, or to that method's default target. */
export function resolveTracking(input: {
  method?: string | null;
  target?: number | null;
  unit?: string | null;
  items?: readonly string[] | null;
}): Tracking {
  const method = input.method && isTrackingMethod(input.method) ? input.method : 'yes_no';
  if (method === 'yes_no') return { method, target: 1, unit: '', items: [] };
  if (method === 'checklist') {
    const items = resolveChecklistItems(input);
    return { method, target: items.length, unit: '', items };
  }
  const unit = trackingHasUnit(method) ? (input.unit ?? '').trim().slice(0, PRODUCT.quests.maxTrackingUnitLength) : '';
  return { method, target: boundedTarget(method, input.target), unit, items: [] };
}

export interface TrackingStep {
  /** Value written to the progress column. Checklist uses a tagged bit mask. */
  progress: number;
  done: boolean;
}

export function encodeChecklistProgress(flags: readonly boolean[]): number {
  let mask = 0;
  flags.forEach((on, index) => {
    if (on && index < PRODUCT.quests.maxChecklistItems) mask |= 1 << index;
  });
  return mask | CHECKLIST_TAG;
}

/** Legacy rows store how many leading tasks are done. New rows store a tagged mask. */
export function decodeChecklistProgress(stored: number, count: number): boolean[] {
  const size = Math.max(0, Math.min(count, PRODUCT.quests.maxChecklistItems));
  if ((stored & CHECKLIST_TAG) === CHECKLIST_TAG) {
    const bits = stored & (CHECKLIST_TAG - 1);
    return Array.from({ length: size }, (_, index) => (bits & (1 << index)) !== 0);
  }
  const filled = Math.min(size, Math.max(0, Math.floor(stored)));
  return Array.from({ length: size }, (_, index) => index < filled);
}

export function checklistFlags(tracking: Tracking, stored: number, complete: boolean): boolean[] {
  const count = Math.max(1, tracking.items.length);
  if (complete) return Array.from({ length: count }, () => true);
  return decodeChecklistProgress(stored, count);
}

/** Units shown on a card or a progress bar. Checklist counts checked tasks, not the raw mask. */
export function trackingUnits(tracking: Tracking, stored: number, complete: boolean): { done: number; total: number } {
  if (tracking.method === 'checklist') {
    const total = Math.max(1, tracking.items.length);
    if (complete) return { done: total, total };
    return { done: decodeChecklistProgress(stored, total).filter(Boolean).length, total };
  }
  const total = Math.max(1, tracking.target);
  if (complete) return { done: total, total };
  return { done: Math.min(total, Math.max(0, stored)), total };
}

function checklistCount(target: number, items: readonly string[]): number {
  if (items.length > 0) return Math.min(items.length, PRODUCT.quests.maxChecklistItems);
  return Math.max(1, target);
}

/**
 * One tap on the quest check.
 * Counter, custom and levels move by one. Yes/no toggles. Checklist checks the next open task.
 * A finished goal reopens. Duration never moves here: minutes come from a focus session.
 */
export function stepTracking(
  method: TrackingMethod,
  progress: number,
  target: number,
  items: readonly string[] = [],
): TrackingStep {
  const goal = Math.max(1, target);
  if (method === 'duration') {
    const current = Math.min(goal, Math.max(0, progress));
    return { progress: current, done: current >= goal };
  }
  if (method === 'checklist') {
    const count = checklistCount(goal, items);
    const flags = decodeChecklistProgress(progress, count);
    if (flags.every(Boolean)) return { progress: encodeChecklistProgress(flags.map(() => false)), done: false };
    const index = flags.findIndex((on) => !on);
    const next = flags.slice();
    if (index >= 0) next[index] = true;
    return { progress: encodeChecklistProgress(next), done: next.every(Boolean) };
  }
  const current = Math.max(0, progress);
  if (current >= goal) return { progress: 0, done: false };
  const next = current + 1;
  return { progress: next, done: next >= goal };
}

/** Moves progress by `delta` and clamps it to the goal. Reaching the goal marks the quest done. */
export function adjustTracking(progress: number, target: number, delta: number): TrackingStep {
  const goal = Math.max(1, target);
  const next = Math.min(goal, Math.max(0, progress + delta));
  return { progress: next, done: next >= goal };
}

/** Writes an absolute progress value. Checklist accepts a tagged mask or a legacy leading count. */
export function commitStoredProgress(
  method: TrackingMethod,
  value: number,
  target: number,
  items: readonly string[] = [],
): TrackingStep {
  if (method === 'checklist') {
    const count = checklistCount(target, items);
    const flags = decodeChecklistProgress(value, count);
    return { progress: encodeChecklistProgress(flags), done: flags.length > 0 && flags.every(Boolean) };
  }
  return adjustTracking(0, method === 'yes_no' ? 1 : target, value);
}

/**
 * Progress from a finished focus session. Already finished quests stay finished.
 * Duration adds whole minutes. Checklist checks the next open task. Every other method counts one.
 */
export function contributeTracking(
  method: TrackingMethod,
  progress: number,
  target: number,
  minutes: number,
  items: readonly string[] = [],
): TrackingStep | null {
  if (method === 'checklist') {
    const count = checklistCount(target, items);
    const flags = decodeChecklistProgress(progress, count);
    if (flags.every(Boolean)) return null;
    const index = flags.findIndex((on) => !on);
    const next = flags.slice();
    if (index >= 0) next[index] = true;
    return { progress: encodeChecklistProgress(next), done: next.every(Boolean) };
  }
  const goal = Math.max(1, target);
  const current = Math.max(0, progress);
  if (current >= goal) return null;
  const gain = method === 'duration' ? Math.floor(minutes) : 1;
  if (gain <= 0) return null;
  const next = Math.min(goal, current + gain);
  return { progress: next, done: next >= goal };
}
