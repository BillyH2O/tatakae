import { addDays } from './time/localDate';
import { JOURNAL_FIELDS, type JournalDraft, type JournalField, type LocalDate } from './types';

/** Stored energy of each face, drained to charged. Matches `PRODUCT.journal.energyStep`. */
export const JOURNAL_ENERGY_LEVELS = [0, 25, 50, 75, 100] as const;

/** Face index (0–4) of a stored energy value; older values on a finer grid go to the nearest face. */
export function energyLevel(value: number): number {
  const step = 100 / (JOURNAL_ENERGY_LEVELS.length - 1);
  return Math.min(JOURNAL_ENERGY_LEVELS.length - 1, Math.max(0, Math.round(value / step)));
}

export const EMPTY_JOURNAL_DRAFT: JournalDraft = {
  mood: null,
  energy: null,
  mainTheme: null,
  ideas: '',
  wentWell: '',
  wentBadly: '',
  toImprove: '',
};

/** Energy as a whole percent on the slider grid, or null when unset. */
export function normalizeEnergy(value: number | null, step: number): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const snapped = Math.round(value / step) * step;
  return Math.min(100, Math.max(0, snapped));
}

/** Trims every text and snaps the energy. Fails on the first field longer than `maxLength`. */
export function normalizeJournalDraft(
  draft: JournalDraft,
  maxLength: number,
  energyStep: number,
): { ok: true; draft: JournalDraft } | { ok: false; reason: 'tooLong'; field: JournalField } {
  const next: JournalDraft = { ...draft, energy: normalizeEnergy(draft.energy, energyStep) };
  for (const field of JOURNAL_FIELDS) {
    const value = draft[field].trim();
    if (value.length > maxLength) return { ok: false, reason: 'tooLong', field };
    next[field] = value;
  }
  return { ok: true, draft: next };
}

/** A day with no mood, no energy, no theme and no text has nothing to keep. */
export function isJournalDraftEmpty(draft: JournalDraft): boolean {
  return draft.mood === null && draft.energy === null && draft.mainTheme === null && JOURNAL_FIELDS.every((field) => draft[field].trim() === '');
}

/** Parts of a day: mood, energy, main theme and the four texts. */
export const JOURNAL_PARTS = JOURNAL_FIELDS.length + 3;

/** How many of the `JOURNAL_PARTS` are filled. */
export function journalDraftProgress(draft: JournalDraft): number {
  return (draft.mood ? 1 : 0) + (draft.energy === null ? 0 : 1) + (draft.mainTheme ? 1 : 0) + JOURNAL_FIELDS.filter((field) => draft[field].trim() !== '').length;
}

/** A day is done when every part of its entry is filled (the rule of the journal quest and its XP). */
export function isJournalDayComplete(draft: JournalDraft): boolean {
  return journalDraftProgress(draft) >= JOURNAL_PARTS;
}

/** Days of `[from, to]` that could be written: up to today, from the first day of use. */
export function journalPlannedDays(
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): LocalDate[] {
  const start = firstTracked !== null && firstTracked > from ? firstTracked : from;
  const end = to < today ? to : today;
  const days: LocalDate[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) days.push(date);
  return days;
}

/** Complete entries out of the days that could be written, like a daily habit. */
export function journalCompletion(
  days: readonly (JournalDraft & { localDate: LocalDate })[],
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  firstTracked: LocalDate | null,
): { done: number; planned: number } {
  const complete = new Set(days.filter(isJournalDayComplete).map((day) => day.localDate));
  const planned = journalPlannedDays(from, to, today, firstTracked);
  return { done: planned.filter((date) => complete.has(date)).length, planned: planned.length };
}
