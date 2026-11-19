import { PRODUCT } from '../config/product';

/** Checklist ratio. `ratio` and `percent` stay null until there is at least one step. */
export interface ChecklistProgress {
  done: number;
  total: number;
  ratio: number | null;
  percent: number | null;
}

/** Unweighted average of measurable checklists. `counted` is how many parts had steps. */
export interface AverageProgress {
  counted: number;
  ratio: number | null;
  percent: number | null;
}

const palette: readonly string[] = PRODUCT.categories.colorPalette;

export function resolveWhyColor(color: string | null | undefined): string {
  if (color && palette.includes(color)) return color;
  return palette[0] ?? PRODUCT.habits.defaultColor;
}

/** Trimmed label, or null when it is empty or longer than the product cap. */
export function normalizeWhyLabel(value: string, maxLength: number): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) return null;
  return trimmed;
}

export function objectiveProgress(steps: readonly { done: boolean }[]): ChecklistProgress {
  const total = steps.length;
  const done = steps.reduce((count, step) => count + (step.done ? 1 : 0), 0);
  if (total === 0) return { done: 0, total: 0, ratio: null, percent: null };
  const ratio = done / total;
  return { done, total, ratio, percent: Math.round(ratio * 100) };
}

export type WhyObjectiveStatus = 'toPlan' | 'inProgress' | 'complete';

/** UI status from checklist steps only (no dates or planning fields). */
export function objectiveStatus(steps: readonly { done: boolean }[]): WhyObjectiveStatus {
  const progress = objectiveProgress(steps);
  if (progress.total === 0) return 'toPlan';
  if (progress.percent === 100) return 'complete';
  return 'inProgress';
}

function isMeasured(part: { ratio: number | null }): part is { ratio: number } {
  return part.ratio !== null;
}

/** Each measurable part weighs the same. Parts with no steps are left out. */
export function averageProgress(parts: readonly { ratio: number | null }[]): AverageProgress {
  const measurable = parts.filter(isMeasured);
  if (measurable.length === 0) return { counted: 0, ratio: null, percent: null };
  const ratio = measurable.reduce((sum, part) => sum + part.ratio, 0) / measurable.length;
  return { counted: measurable.length, ratio, percent: Math.round(ratio * 100) };
}

export function domainProgress(objectives: readonly { steps: readonly { done: boolean }[] }[]): AverageProgress {
  return averageProgress(objectives.map((objective) => objectiveProgress(objective.steps)));
}

/** Steps checked out of every step of every tree, whatever the period. */
export function treeStepTotals(
  domains: readonly { objectives: readonly { steps: readonly { done: boolean }[] }[] }[],
): ChecklistProgress {
  return objectiveProgress(domains.flatMap((domain) => domain.objectives.flatMap((objective) => objective.steps)));
}
