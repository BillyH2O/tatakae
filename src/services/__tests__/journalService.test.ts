/** @jest-environment node */
import { getJournalDay, listAllJournalDays, listJournalDays, listJournalMoods } from '../../db/repositories';
import { EMPTY_JOURNAL_DRAFT } from '../../domain/journal';
import { asLocalDate } from '../../domain/time/localDate';
import { createMigratedDb, T0 } from '../../test/factories';
import type { Clock } from '../clock';
import { dataEvents } from '../dataEvents';
import { getJournalCardIcon, JournalEntryError, saveJournalDay, setJournalCardIcon } from '../journalService';

const clock: Clock = { now: () => T0 };
const day = asLocalDate('2026-10-22');

describe('saveJournalDay', () => {
  it('stores a day, replaces it, then drops an empty page', async () => {
    const db = await createMigratedDb();
    const topics: string[] = [];
    const stop = dataEvents.subscribe((emitted) => topics.push(...emitted));
    try {
      await saveJournalDay(db, clock, day, { ...EMPTY_JOURNAL_DRAFT, mood: 'good', wentWell: '  Ran 5 km. ' });
      expect(await getJournalDay(db, day)).toMatchObject({ mood: 'good', wentWell: 'Ran 5 km.', ideas: '' });

      await saveJournalDay(db, clock, day, { ...EMPTY_JOURNAL_DRAFT, toImprove: 'Sleep earlier.' });
      expect(await getJournalDay(db, day)).toMatchObject({ mood: null, wentWell: '', toImprove: 'Sleep earlier.' });

      await saveJournalDay(db, clock, day, { ...EMPTY_JOURNAL_DRAFT, ideas: '   ' });
      expect(await getJournalDay(db, day)).toBeNull();
      expect(topics).toEqual(['journal', 'journal', 'journal']);
    } finally {
      stop();
    }
  });

  it('keeps a day that only has an energy level, snapped to the step', async () => {
    const db = await createMigratedDb();
    await saveJournalDay(db, clock, day, { ...EMPTY_JOURNAL_DRAFT, energy: 64 });
    expect(await getJournalDay(db, day)).toMatchObject({ mood: null, energy: 75 });
  });

  it('keeps a day that only has a mood and lists it', async () => {
    const db = await createMigratedDb();
    await saveJournalDay(db, clock, day, { ...EMPTY_JOURNAL_DRAFT, mood: 'awful' });
    const moods = await listJournalMoods(db, asLocalDate('2026-10-19'), day);
    expect([...moods]).toEqual([[day, 'awful']]);
    expect((await listJournalDays(db, asLocalDate('2026-10-19'), day)).map((entry) => entry.localDate)).toEqual([day]);
    await saveJournalDay(db, clock, asLocalDate('2026-10-20'), { ...EMPTY_JOURNAL_DRAFT, ideas: 'Earlier' });
    expect((await listAllJournalDays(db)).map((entry) => entry.localDate)).toEqual([day, '2026-10-20']);
  });

  it('stores the main theme alone', async () => {
    const db = await createMigratedDb();
    await saveJournalDay(db, clock, day, { ...EMPTY_JOURNAL_DRAFT, mainTheme: 'gratitude' });
    expect(await getJournalDay(db, day)).toMatchObject({ mainTheme: 'gratitude', mood: null });
  });

  it('keeps the card icon choice, theme by default', async () => {
    const db = await createMigratedDb();
    expect(await getJournalCardIcon(db)).toBe('theme');
    await setJournalCardIcon(db, clock, 'mood');
    expect(await getJournalCardIcon(db)).toBe('mood');
  });

  it('refuses a future day', async () => {
    const db = await createMigratedDb();
    const tomorrow = asLocalDate('2026-10-23');
    await expect(saveJournalDay(db, clock, tomorrow, { ...EMPTY_JOURNAL_DRAFT, mood: 'great' })).rejects.toBeInstanceOf(
      JournalEntryError,
    );
    expect(await getJournalDay(db, tomorrow)).toBeNull();
  });
});
