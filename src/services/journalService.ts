import { PRODUCT } from '../config/product';
import { APP_STATE_KEYS } from '../config/appStateKeys';
import { appStateRepo, deleteJournalDay, getJournalDay, insertXpOnce, settingsRepo, upsertJournalDay } from '../db/repositories';
import { SETTINGS_KEYS } from '../config/settingsKeys';
import type { SqlDb } from '../db/SqlDb';
import { isJournalDraftEmpty, JOURNAL_PARTS, journalDraftProgress, normalizeJournalDraft } from '../domain/journal';
import { questSourceKey } from '../domain/questBoard';
import { asLocalDate, toLocalDate } from '../domain/time/localDate';
import type { JournalCardIcon, JournalDraft, JournalField, LocalDate } from '../domain/types';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';
import { type IdGenerator, newId } from './ids';

export class JournalEntryError extends Error {
  constructor(
    readonly reason: 'tooLong' | 'future',
    readonly field: JournalField | null = null,
  ) {
    super(reason);
    this.name = 'JournalEntryError';
  }
}

/**
 * Stores the mood, energy and texts of a local day. An empty day is removed. Completing today's
 * entry on the day itself earns `PRODUCT.questBoard.journalDayXp` once (back-filled days earn none).
 */
export async function saveJournalDay(
  db: SqlDb,
  clock: Clock,
  localDate: LocalDate,
  draft: JournalDraft,
  ids: IdGenerator = newId,
): Promise<void> {
  const date = asLocalDate(localDate);
  const today = toLocalDate(clock.now());
  if (date > today) throw new JournalEntryError('future');
  const normalized = normalizeJournalDraft(draft, PRODUCT.journal.maxFieldLength, PRODUCT.journal.energyStep);
  if (!normalized.ok) throw new JournalEntryError(normalized.reason, normalized.field);
  const earned = await db.transaction(async (tx) => {
    if (isJournalDraftEmpty(normalized.draft)) {
      await deleteJournalDay(tx, date);
      return false;
    }
    await upsertJournalDay(tx, date, normalized.draft, clock.now());
    const xp = PRODUCT.questBoard.journalDayXp;
    if (date !== today || xp <= 0 || journalDraftProgress(normalized.draft) < JOURNAL_PARTS) return false;
    return insertXpOnce(
      tx,
      { id: ids(), sourceKey: questSourceKey.journalDay(date), sessionId: null, amount: xp, ruleVersion: PRODUCT.xp.ruleVersion },
      clock.now(),
    );
  });
  if (earned) dataEvents.emit('journal', 'xp');
  else dataEvents.emit('journal');
}

/** Icon shown on journal cards. The main theme unless the user picked the mood. */
export async function getJournalCardIcon(db: SqlDb): Promise<JournalCardIcon> {
  const stored = await settingsRepo.get<JournalCardIcon>(db, SETTINGS_KEYS.journalCardIcon);
  return stored === 'mood' ? 'mood' : 'theme';
}

export async function setJournalCardIcon(db: SqlDb, clock: Clock, icon: JournalCardIcon): Promise<void> {
  await settingsRepo.set(db, SETTINGS_KEYS.journalCardIcon, icon, clock.now());
  dataEvents.emit('settings');
}

/** Records that the why was read today (one of the journal's daily steps). */
export async function markWhyRead(db: SqlDb, clock: Clock): Promise<void> {
  const today = toLocalDate(clock.now());
  await db.transaction(async (tx) => {
    await appStateRepo.set(tx, APP_STATE_KEYS.whyReadOn, today, clock.now());
  });
  dataEvents.emit('journal');
}

export interface JournalDayStatus {
  /** "My why" opened that day. */
  whyRead: boolean;
  /** Every part of the day's entry filled. */
  entryDone: boolean;
}

/** The journal's two daily steps on `localDate`. */
export async function journalDayStatus(db: SqlDb, localDate: LocalDate): Promise<JournalDayStatus> {
  const [readOn, day] = await Promise.all([
    appStateRepo.get<LocalDate>(db, APP_STATE_KEYS.whyReadOn),
    getJournalDay(db, localDate),
  ]);
  return {
    whyRead: readOn === localDate,
    entryDone: day !== null && journalDraftProgress(day) >= JOURNAL_PARTS,
  };
}

/** Journal steps still open on `localDate`: reading the why, then a complete entry (0..2). */
export function journalStepsLeft(status: JournalDayStatus): number {
  return (status.whyRead ? 0 : 1) + (status.entryDone ? 0 : 1);
}
