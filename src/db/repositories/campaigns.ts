import type { LocalDate } from '../../domain/types';
import type { SqlDb } from '../SqlDb';

export interface CampaignEnrollmentRow {
  campaignId: string;
  joinedOn: LocalDate;
  /** The campaign's JSON as last read from the server; parsed by the service. */
  definition: string;
}

export interface CampaignCheckRow {
  campaignId: string;
  questId: string;
  localDate: LocalDate;
}

type EnrollmentDbRow = { campaign_id: string; joined_on: string; definition: string };

const toEnrollment = (row: EnrollmentDbRow): CampaignEnrollmentRow => ({
  campaignId: row.campaign_id,
  joinedOn: row.joined_on as LocalDate,
  definition: row.definition,
});

export async function listCampaignEnrollments(db: SqlDb): Promise<CampaignEnrollmentRow[]> {
  const rows = await db.all<EnrollmentDbRow>(
    'SELECT campaign_id, joined_on, definition FROM campaign_enrollments ORDER BY joined_on, campaign_id',
  );
  return rows.map(toEnrollment);
}

export async function getCampaignEnrollment(db: SqlDb, campaignId: string): Promise<CampaignEnrollmentRow | null> {
  const row = await db.get<EnrollmentDbRow>(
    'SELECT campaign_id, joined_on, definition FROM campaign_enrollments WHERE campaign_id = ?',
    [campaignId],
  );
  return row ? toEnrollment(row) : null;
}

/** Joins once: joining again keeps the first day. */
export async function insertCampaignEnrollment(
  db: SqlDb,
  input: { campaignId: string; joinedOn: LocalDate; definition: string },
  now: number,
): Promise<void> {
  await db.run(
    `INSERT OR IGNORE INTO campaign_enrollments (campaign_id, joined_on, definition, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [input.campaignId, input.joinedOn, input.definition, now, now],
  );
}

/** Refreshes the stored copy of a joined campaign (no-op when it did not change). */
export async function updateCampaignDefinition(db: SqlDb, campaignId: string, definition: string, now: number): Promise<void> {
  await db.run(
    'UPDATE campaign_enrollments SET definition = ?, updated_at = ? WHERE campaign_id = ? AND definition <> ?',
    [definition, now, campaignId, definition],
  );
}

/** Leaves a campaign: its checks go with it (foreign key cascade). */
export async function deleteCampaignEnrollment(db: SqlDb, campaignId: string): Promise<void> {
  await db.run('DELETE FROM campaign_checks WHERE campaign_id = ?', [campaignId]);
  await db.run('DELETE FROM campaign_enrollments WHERE campaign_id = ?', [campaignId]);
}

export async function listCampaignChecks(db: SqlDb, campaignId: string): Promise<CampaignCheckRow[]> {
  const rows = await db.all<{ quest_id: string; local_date: string }>(
    'SELECT quest_id, local_date FROM campaign_checks WHERE campaign_id = ? ORDER BY local_date',
    [campaignId],
  );
  return rows.map((row) => ({ campaignId, questId: row.quest_id, localDate: row.local_date as LocalDate }));
}

/** Ticks or unticks one check quest for one day. Returns whether it is now ticked. */
export async function toggleCampaignCheckRow(
  db: SqlDb,
  input: { campaignId: string; questId: string; localDate: LocalDate },
  now: number,
): Promise<boolean> {
  const removed = await db.run(
    'DELETE FROM campaign_checks WHERE campaign_id = ? AND quest_id = ? AND local_date = ?',
    [input.campaignId, input.questId, input.localDate],
  );
  if (removed.changes > 0) return false;
  await db.run(
    'INSERT INTO campaign_checks (campaign_id, quest_id, local_date, completed_at) VALUES (?, ?, ?, ?)',
    [input.campaignId, input.questId, input.localDate, now],
  );
  return true;
}

/** XP already earned by one campaign (its day rewards and the finish bonus). */
export async function campaignXpEarned(db: SqlDb, campaignId: string): Promise<number> {
  const row = await db.get<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM xp_transactions WHERE source_key LIKE ? ESCAPE '\\'",
    [`campaign:${campaignId.replace(/[\\%_]/g, (c) => `\\${c}`)}:%`],
  );
  return row?.total ?? 0;
}
