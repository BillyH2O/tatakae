import { asLocalDate } from '../time/localDate';
import type { JournalDraft } from '../types';
import {
  EMPTY_JOURNAL_DRAFT,
  isJournalDraftEmpty,
  energyLevel,
  isJournalDayComplete,
  journalCompletion,
  journalDraftProgress,
  normalizeEnergy,
  normalizeJournalDraft,
} from '../journal';

describe('normalizeJournalDraft', () => {
  it('trims every text and keeps the mood', () => {
    expect(
      normalizeJournalDraft({ ...EMPTY_JOURNAL_DRAFT, mood: 'good', ideas: '  Quiet morning.  ', toImprove: ' Sleep ' }, 40, 10),
    ).toEqual({ ok: true, draft: { ...EMPTY_JOURNAL_DRAFT, mood: 'good', ideas: 'Quiet morning.', toImprove: 'Sleep' } });
  });

  it('names the first field that is too long', () => {
    expect(normalizeJournalDraft({ ...EMPTY_JOURNAL_DRAFT, wentBadly: 'abcdef' }, 5, 10)).toEqual({
      ok: false,
      reason: 'tooLong',
      field: 'wentBadly',
    });
  });
});

describe('isJournalDraftEmpty / journalDraftProgress', () => {
  it('treats blank texts without a mood as empty', () => {
    expect(isJournalDraftEmpty({ ...EMPTY_JOURNAL_DRAFT, ideas: '   ' })).toBe(true);
    expect(isJournalDraftEmpty({ ...EMPTY_JOURNAL_DRAFT, mood: 'okay' })).toBe(false);
    expect(isJournalDraftEmpty({ ...EMPTY_JOURNAL_DRAFT, energy: 0 })).toBe(false);
  });

  it('counts the mood and each written part', () => {
    expect(journalDraftProgress(EMPTY_JOURNAL_DRAFT)).toBe(0);
    expect(journalDraftProgress({ ...EMPTY_JOURNAL_DRAFT, mood: 'great', wentWell: 'Ran', toImprove: ' ' })).toBe(2);
    expect(journalDraftProgress({ ...EMPTY_JOURNAL_DRAFT, energy: 70 })).toBe(1);
  });
});

describe('normalizeEnergy', () => {
  it('snaps to the step and stays within 0–100', () => {
    expect(normalizeEnergy(67, 10)).toBe(70);
    expect(normalizeEnergy(-5, 10)).toBe(0);
    expect(normalizeEnergy(130, 10)).toBe(100);
    expect(normalizeEnergy(null, 10)).toBeNull();
  });

  it('maps stored energy to the nearest of the five faces', () => {
    expect(energyLevel(0)).toBe(0);
    expect(energyLevel(50)).toBe(2);
    expect(energyLevel(70)).toBe(3);
    expect(energyLevel(100)).toBe(4);
    expect(energyLevel(140)).toBe(4);
  });
});

describe('journalCompletion', () => {
  const full: JournalDraft = {
    ...EMPTY_JOURNAL_DRAFT,
    mood: 'good',
    energy: 50,
    mainTheme: 'progress',
    ideas: 'a',
    wentWell: 'b',
    wentBadly: 'c',
    toImprove: 'd',
  };
  const day = (date: string, draft = full) => ({ ...draft, localDate: asLocalDate(date) });

  it('a day is done only when every part is filled', () => {
    expect(isJournalDayComplete(full)).toBe(true);
    expect(isJournalDayComplete({ ...full, toImprove: '' })).toBe(false);
  });

  it('counts complete days out of the days so far, from the first day of use', () => {
    const days = [day('2026-10-19'), day('2026-10-20', { ...full, mood: null }), day('2026-10-21'), day('2026-10-26')];
    // Week of 19–25 Oct, today the 22nd, first use on the 20th: 20, 21, 22 can be written.
    expect(
      journalCompletion(days, asLocalDate('2026-10-19'), asLocalDate('2026-10-25'), asLocalDate('2026-10-22'), asLocalDate('2026-10-20')),
    ).toEqual({ done: 1, planned: 3 });
  });

  it('a period in the future has nothing planned', () => {
    expect(
      journalCompletion([], asLocalDate('2026-11-01'), asLocalDate('2026-11-07'), asLocalDate('2026-10-22'), null),
    ).toEqual({ done: 0, planned: 0 });
  });
});
