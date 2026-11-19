import { MIGRATION_001_INIT } from './001_init';
import { MIGRATION_002_HABIT_STYLE } from './002_habit_style';
import { MIGRATION_003_PROFILE_WHY } from './003_profile_why';
import { MIGRATION_004_TRACKING_METHOD } from './004_tracking_method';
import { MIGRATION_005_TRACKING_PROGRESS } from './005_tracking_progress';
import { MIGRATION_006_TASK_STYLE } from './006_task_style';
import { MIGRATION_007_WHY_GOALS } from './007_why_goals';
import { MIGRATION_008_WHY_STEP_DETAIL } from './008_why_step_detail';
import { MIGRATION_009_WHY_STEP_ICON } from './009_why_step_icon';
import { MIGRATION_010_JOURNAL_ENTRIES } from './010_journal_entries';
import { MIGRATION_011_JOURNAL_DAYS } from './011_journal_days';
import { MIGRATION_012_WHY_PHOTOS } from './012_why_photos';
import { MIGRATION_013_APP_BLOCKER } from './013_app_blocker';
import { MIGRATION_014_JOURNAL_ENERGY } from './014_journal_energy';
import { MIGRATION_015_JOURNAL_THEME } from './015_journal_theme';
import { MIGRATION_016_WHY_DOMAIN_ICON } from './016_why_domain_icon';
import { MIGRATION_017_WHY_OBJECTIVE_LOOK } from './017_why_objective_look';
import { MIGRATION_018_SYNC_OUTBOX } from './018_sync_outbox';
import { MIGRATION_019_BLOCKER_FAMILIES } from './019_blocker_families';
import { MIGRATION_020_BLOCKER_FAMILY_POMODORO } from './020_blocker_family_pomodoro';
import { MIGRATION_021_QUEST_IMAGE } from './021_quest_image';
import { MIGRATION_022_SCREEN_TIME } from './022_screen_time';
import { MIGRATION_023_CAMPAIGNS } from './023_campaigns';
import { MIGRATION_024_FIXED_CATEGORIES } from './024_fixed_categories';
import { MIGRATION_025_SESSION_LINK_INDEXES } from './025_session_link_indexes';
import { MIGRATION_026_BLOCKER_FAMILY_ICON } from './026_blocker_family_icon';
import { MIGRATION_027_HABIT_POLARITY } from './027_habit_polarity';
import type { Migration } from './types';

/** Ordered, append-only. A shipped migration is never edited. */
export const MIGRATIONS: readonly Migration[] = [
  MIGRATION_001_INIT,
  MIGRATION_002_HABIT_STYLE,
  MIGRATION_003_PROFILE_WHY,
  MIGRATION_004_TRACKING_METHOD,
  MIGRATION_005_TRACKING_PROGRESS,
  MIGRATION_006_TASK_STYLE,
  MIGRATION_007_WHY_GOALS,
  MIGRATION_008_WHY_STEP_DETAIL,
  MIGRATION_009_WHY_STEP_ICON,
  MIGRATION_010_JOURNAL_ENTRIES,
  MIGRATION_011_JOURNAL_DAYS,
  MIGRATION_012_WHY_PHOTOS,
  MIGRATION_013_APP_BLOCKER,
  MIGRATION_014_JOURNAL_ENERGY,
  MIGRATION_015_JOURNAL_THEME,
  MIGRATION_016_WHY_DOMAIN_ICON,
  MIGRATION_017_WHY_OBJECTIVE_LOOK,
  MIGRATION_018_SYNC_OUTBOX,
  MIGRATION_019_BLOCKER_FAMILIES,
  MIGRATION_020_BLOCKER_FAMILY_POMODORO,
  MIGRATION_021_QUEST_IMAGE,
  MIGRATION_022_SCREEN_TIME,
  MIGRATION_023_CAMPAIGNS,
  MIGRATION_024_FIXED_CATEGORIES,
  MIGRATION_025_SESSION_LINK_INDEXES,
  MIGRATION_026_BLOCKER_FAMILY_ICON,
  MIGRATION_027_HABIT_POLARITY,
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;
