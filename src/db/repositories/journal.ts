import type { JournalDay, JournalDraft, JournalMood, JournalTheme, LocalDate } from '../../domain/types';
import type { SqlDb } from '../SqlDb';

interface JournalDayRow {
  local_date: string;
  mood: string | null;
  energy: number | null;
  main_theme: string | null;
  ideas: string;
  went_well: string;
  went_badly: string;
  to_improve: string;
  created_at: number;
  updated_at: number;
}

const DAY_COLUMNS = 'local_date, mood, energy, main_theme, ideas, went_well, went_badly, to_improve, created_at, updated_at';

export async function getJournalDay(db: SqlDb, localDate: LocalDate): Promise<JournalDay | null> {
  const row = await db.get<JournalDayRow>(`SELECT ${DAY_COLUMNS} FROM journal_days WHERE local_date = ?`, [localDate]);
  return row ? toJournalDay(row) : null;
}

/** Every stored day in [from, to], oldest first. */
export async function listJournalDays(db: SqlDb, from: LocalDate, to: LocalDate): Promise<JournalDay[]> {
  const rows = await db.all<JournalDayRow>(
    `SELECT ${DAY_COLUMNS} FROM journal_days WHERE local_date BETWEEN ? AND ? ORDER BY local_date`,
    [from, to],
  );
  return rows.map(toJournalDay);
}

/** Every stored day, newest first. */
export async function listAllJournalDays(db: SqlDb): Promise<JournalDay[]> {
  const rows = await db.all<JournalDayRow>(`SELECT ${DAY_COLUMNS} FROM journal_days ORDER BY local_date DESC`);
  return rows.map(toJournalDay);
}

function toJournalDay(row: JournalDayRow): JournalDay {
  return {
    localDate: row.local_date as LocalDate,
    mood: row.mood as JournalMood | null,
    energy: row.energy,
    mainTheme: row.main_theme as JournalTheme | null,
    ideas: row.ideas,
    wentWell: row.went_well,
    wentBadly: row.went_badly,
    toImprove: row.to_improve,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Moods of the days in [from, to] that have one. */
export async function listJournalMoods(
  db: SqlDb,
  from: LocalDate,
  to: LocalDate,
): Promise<Map<LocalDate, JournalMood>> {
  const rows = await db.all<{ local_date: string; mood: string }>(
    'SELECT local_date, mood FROM journal_days WHERE local_date BETWEEN ? AND ? AND mood IS NOT NULL',
    [from, to],
  );
  return new Map(rows.map((row) => [row.local_date as LocalDate, row.mood as JournalMood]));
}

export async function upsertJournalDay(db: SqlDb, localDate: LocalDate, draft: JournalDraft, now: number): Promise<void> {
  await db.run(
    `INSERT INTO journal_days
       (local_date, mood, energy, main_theme, ideas, went_well, went_badly, to_improve, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(local_date) DO UPDATE SET
       mood = excluded.mood, energy = excluded.energy, main_theme = excluded.main_theme, ideas = excluded.ideas, went_well = excluded.went_well,
       went_badly = excluded.went_badly, to_improve = excluded.to_improve, updated_at = excluded.updated_at`,
    [localDate, draft.mood, draft.energy, draft.mainTheme, draft.ideas, draft.wentWell, draft.wentBadly, draft.toImprove, now, now],
  );
}

export async function deleteJournalDay(db: SqlDb, localDate: LocalDate): Promise<void> {
  await db.run('DELETE FROM journal_days WHERE local_date = ?', [localDate]);
}
