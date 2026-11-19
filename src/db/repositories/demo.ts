import { PRODUCT } from '../../config/product';
import type { SqlDb } from '../SqlDb';

// Children first (foreign keys). `wallets` is kept: the single crystal wallet exists from migration 001.
// `categories` is kept: the 8 fixed rows come from migration 024 and are only reset (shown, default order).
// `sync_meta` is kept too (single row from 018); the outbox goes last, after the deletes it may log.
const TABLES_TO_WIPE = [
  'campaign_checks',
  'campaign_enrollments',
  'journal_days',
  'journal_entries',
  'why_photos',
  'why_step_subtasks',
  'why_step_resources',
  'why_steps',
  'why_objectives',
  'why_domains',
  'blocker_sessions',
  'blocker_schedules',
  'blocker_limits',
  'blocker_selections',
  'blocking_events',
  'screen_time_usage',
  'screen_time_apps',
  'scheduled_notifications',
  'wallet_transactions',
  'xp_transactions',
  'session_corrections',
  'focus_ratings',
  'session_day_segments',
  'session_pauses',
  'sessions',
  'habit_occurrences',
  'habits',
  'tasks',
  'daily_goal_versions',
  'weekly_goal_versions',
  'settings',
  'app_state',
  'profile',
  'sync_outbox',
] as const;

/** Empties every user table. Only the demo seeding calls it, after checking it is on the demo database. */
export async function wipeUserData(db: SqlDb): Promise<void> {
  for (const table of TABLES_TO_WIPE) await db.run(`DELETE FROM ${table}`);
  for (const [index, category] of PRODUCT.categories.fixed.entries()) {
    await db.run('UPDATE categories SET archived_at = NULL, sort_order = ? WHERE id = ?', [index, category.id]);
  }
}

/** Names of the tables `wipeUserData` empties (tested against the real schema). */
export const WIPED_TABLES: readonly string[] = TABLES_TO_WIPE;