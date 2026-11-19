import type { SqlDb } from '../SqlDb';
import type { Migration } from './types';

/**
 * Campaigns the player joined (Quests > Event). `definition` is the campaign's JSON as last read from
 * the server, so the recap survives the admin deleting it. `campaign_checks` holds the "check"
 * quests ticked on their day; metric quests are measured, never stored. Kept apart from habits on
 * purpose: a campaign never touches habit streaks or stats.
 * Local only: these tables are not synced.
 */
export const MIGRATION_023_CAMPAIGNS: Migration = {
  version: 23,
  name: 'campaigns',
  async up(tx: SqlDb) {
    await tx.exec(`
      CREATE TABLE campaign_enrollments (
        campaign_id TEXT PRIMARY KEY NOT NULL,
        joined_on TEXT NOT NULL,
        definition TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE campaign_checks (
        campaign_id TEXT NOT NULL REFERENCES campaign_enrollments(campaign_id) ON DELETE CASCADE,
        quest_id TEXT NOT NULL,
        local_date TEXT NOT NULL,
        completed_at INTEGER NOT NULL,
        PRIMARY KEY (campaign_id, quest_id, local_date)
      );
    `);
  },
};
