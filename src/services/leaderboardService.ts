import { APP_STATE_KEYS } from '../config/appStateKeys';
import { PRODUCT } from '../config/product';
import {
  appStateRepo,
  firstScreenTimeDay,
  getProfile,
  listScreenTimeApps,
  listScreenTimeUsage,
  listTimerSessionFacts,
  totalXp,
} from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import {
  buildLeaderboardSnapshot,
  demoLeaderboardPlayers,
  entryFromStats,
  type LeaderboardBoard,
  type LeaderboardEntry,
  type LeaderboardMetric,
  type LeaderboardPeriod,
  type LeaderboardPeriodStats,
  leaderboardPeriodKey,
  type MyLeaderboardRank,
  parseLeaderboardBoard,
  parseMyRank,
  rankEntries,
} from '../domain/leaderboard';
import { screenSecondsByDay } from '../domain/screenTime';
import { toLocalDate } from '../domain/time/localDate';
import type { LocalDate } from '../domain/types';
import type { Clock } from './clock';
import { track } from './analytics';
import { dataEvents } from './dataEvents';
import { type AvatarThumbnail, avatarThumbnail } from './leaderboard/avatarThumbnail';
import {
  fetchLeaderboardBoard,
  fetchMyLeaderboardRank,
  leaveLeaderboardBoard,
  type LeaderboardSnapshotBody,
  putLeaderboardSnapshot,
} from './leaderboard/leaderboardApi';
import { EventQuestApiError } from './questBoard/eventQuestApi';
import { getScreenTimeSource } from './screenTimeService';
import { AuthError } from './sync/authClient';

/** This device's place in the world leaderboard (never synced: the server is the truth). */
export interface LeaderboardMembership {
  joined: boolean;
  sharePhoto: boolean;
  playerId: string | null;
  lastPushAt: number | null;
  /** Version of the photo the server holds; null when it shows the app logo. */
  avatarVersion: string | null;
}

export interface LeaderboardBoardCache {
  fetchedAt: number;
  board: LeaderboardBoard;
  /** Null when signed out. */
  mine: MyLeaderboardRank | null;
}

/** By `period:metric`. */
export type LeaderboardCaches = Record<string, LeaderboardBoardCache>;

const NOT_JOINED: LeaderboardMembership = {
  joined: false,
  sharePhoto: true,
  playerId: null,
  lastPushAt: null,
  avatarVersion: null,
};

export const boardCacheKey = (period: LeaderboardPeriod, metric: LeaderboardMetric) => `${period}:${metric}`;

export async function getLeaderboardMembership(db: SqlDb): Promise<LeaderboardMembership> {
  const stored = await appStateRepo.get<Partial<LeaderboardMembership>>(db, APP_STATE_KEYS.leaderboard);
  return { ...NOT_JOINED, ...stored };
}

async function saveMembership(db: SqlDb, clock: Clock, patch: Partial<LeaderboardMembership>): Promise<LeaderboardMembership> {
  const next = { ...(await getLeaderboardMembership(db)), ...patch };
  await appStateRepo.set(db, APP_STATE_KEYS.leaderboard, next, clock.now());
  return next;
}

export async function getLeaderboardCaches(db: SqlDb): Promise<LeaderboardCaches> {
  return (await appStateRepo.get<LeaderboardCaches>(db, APP_STATE_KEYS.leaderboardBoards)) ?? {};
}

// --- Snapshot ----------------------------------------------------------------------------------

export interface SnapshotDeps {
  /** True where this device measures screen time (Android with usage access). */
  measuresScreenTime?: () => Promise<boolean>;
}

const measuresScreenTime = async () => (await getScreenTimeSource()).kind === 'measured';

/** This device's three periods, measured from its own data only. */
export async function loadLeaderboardSnapshot(
  db: SqlDb,
  clock: Clock,
  deps: SnapshotDeps = {},
): Promise<LeaderboardPeriodStats[]> {
  const now = clock.now();
  const today = toLocalDate(now);
  const timerSessions = await listTimerSessionFacts(db, 0, now + 1);
  let screenByDay: ReadonlyMap<LocalDate, number> | null = null;
  let screenFirstDay: LocalDate | null = null;
  if (await (deps.measuresScreenTime ?? measuresScreenTime)().catch(() => false)) {
    screenFirstDay = await firstScreenTimeDay(db);
    if (screenFirstDay !== null) {
      const [rows, apps] = await Promise.all([listScreenTimeUsage(db, screenFirstDay, today), listScreenTimeApps(db)]);
      screenByDay = screenSecondsByDay(rows, apps);
    }
  }
  return buildLeaderboardSnapshot(
    { timerSessions, screenByDay, screenFirstDay, today },
    { activeDayMinSec: PRODUCT.leaderboard.activeDayMinSec },
  );
}

// --- Push --------------------------------------------------------------------------------------

export type LeaderboardPushOutcome = 'skipped' | 'throttled' | 'sent' | 'offline' | 'signedOut';

export interface PushDeps extends SnapshotDeps {
  put?: (body: LeaderboardSnapshotBody) => Promise<{ playerId: string | null }>;
  thumbnail?: (uri: string | null) => Promise<AvatarThumbnail | null>;
}

/** Sends the snapshot of a joined player now. Throws the API or account error. */
async function sendSnapshot(
  db: SqlDb,
  clock: Clock,
  membership: LeaderboardMembership,
  deps: PushDeps,
): Promise<'sent' | 'skipped'> {
  const profile = await getProfile(db);
  if (!profile) return 'skipped';
  const now = clock.now();
  const [stats, xp] = await Promise.all([loadLeaderboardSnapshot(db, clock, deps), totalXp(db)]);
  const body: LeaderboardSnapshotBody = { pseudo: profile.displayName, totalXp: Math.max(0, Math.floor(xp)), stats };
  const photo = membership.sharePhoto ? await (deps.thumbnail ?? avatarThumbnail)(profile.avatarUri) : null;
  if (photo && photo.version !== membership.avatarVersion) body.avatar = photo;
  else if (!photo && membership.avatarVersion !== null) body.avatar = null;

  const { playerId } = await (deps.put ?? putLeaderboardSnapshot)(body);
  await saveMembership(db, clock, {
    ...membership,
    lastPushAt: now,
    playerId: playerId ?? membership.playerId,
    avatarVersion: body.avatar === undefined ? membership.avatarVersion : (body.avatar?.version ?? null),
  });
  dataEvents.emit('leaderboard');
  return 'sent';
}

/**
 * Sends this player's snapshot at most every `pushMinIntervalMin` (unless `force`). Does nothing
 * when the player has not joined. The photo is only sent when it changed. Never throws for a
 * network, account or server refusal: the next trigger tries again.
 */
export async function pushLeaderboard(
  db: SqlDb,
  clock: Clock,
  options: { force?: boolean } & PushDeps = {},
): Promise<LeaderboardPushOutcome> {
  const membership = await getLeaderboardMembership(db);
  if (!membership.joined) return 'skipped';
  if (
    !options.force &&
    membership.lastPushAt !== null &&
    clock.now() - membership.lastPushAt < PRODUCT.leaderboard.pushMinIntervalMin * 60_000
  ) {
    return 'throttled';
  }
  try {
    return await sendSnapshot(db, clock, membership, options);
  } catch (error) {
    if (error instanceof EventQuestApiError && error.code === 'too_soon') return 'throttled';
    if (error instanceof AuthError && error.code === 'expired') return 'signedOut';
    if (error instanceof AuthError || error instanceof EventQuestApiError) return 'offline';
    throw error;
  }
}

/** Enters the world ranking: the first snapshot is sent at once. Errors reach the caller. */
export async function joinLeaderboard(
  db: SqlDb,
  clock: Clock,
  options: { sharePhoto: boolean } & PushDeps,
): Promise<void> {
  // Saved as joined only once the server has the player.
  const joined: LeaderboardMembership = {
    ...(await getLeaderboardMembership(db)),
    joined: true,
    sharePhoto: options.sharePhoto,
    lastPushAt: null,
    avatarVersion: null,
  };
  if ((await sendSnapshot(db, clock, joined, options)) === 'skipped') throw new Error('No profile to rank');
  track({ name: 'leaderboard_join', props: { sharePhoto: options.sharePhoto } });
}

/** Shares or hides the profile photo (hidden: the app logo is shown). */
export async function setLeaderboardPhotoShared(
  db: SqlDb,
  clock: Clock,
  sharePhoto: boolean,
  deps: PushDeps = {},
): Promise<void> {
  await saveMembership(db, clock, { sharePhoto });
  dataEvents.emit('leaderboard');
  await pushLeaderboard(db, clock, { ...deps, force: true });
}

/** Leaves the ranking: the server forgets the player, the cached rows of "me" are dropped. */
export async function leaveLeaderboard(
  db: SqlDb,
  clock: Clock,
  deps: { leave?: () => Promise<void> } = {},
): Promise<void> {
  await (deps.leave ?? leaveLeaderboardBoard)();
  const caches = await getLeaderboardCaches(db);
  for (const cache of Object.values(caches)) cache.mine = cache.mine ? { ...cache.mine, me: null } : null;
  await db.transaction(async (tx) => {
    await appStateRepo.set(tx, APP_STATE_KEYS.leaderboardBoards, caches, clock.now());
    await appStateRepo.set(tx, APP_STATE_KEYS.leaderboard, { ...NOT_JOINED }, clock.now());
  });
  dataEvents.emit('leaderboard');
}

// --- Boards ------------------------------------------------------------------------------------

export type LeaderboardRefreshOutcome = 'fresh' | 'updated' | 'offline';

export interface RefreshDeps {
  fetchBoard?: (period: LeaderboardPeriod, key: string, metric: LeaderboardMetric) => Promise<unknown>;
  fetchMine?: (period: LeaderboardPeriod, key: string, metric: LeaderboardMetric) => Promise<unknown>;
}

/**
 * Reloads one board at most every `refreshMin` (unless `force`). Offline, the last copy stays in
 * use. Signed in, the player's own rank comes along and keeps the membership in step with the
 * server (joined or left from another device).
 */
export async function refreshLeaderboard(
  db: SqlDb,
  clock: Clock,
  period: LeaderboardPeriod,
  metric: LeaderboardMetric,
  options: { force?: boolean } & RefreshDeps = {},
): Promise<LeaderboardRefreshOutcome> {
  const now = clock.now();
  const key = leaderboardPeriodKey(period, toLocalDate(now));
  const cacheKey = boardCacheKey(period, metric);
  const cached = (await getLeaderboardCaches(db))[cacheKey];
  if (
    !options.force &&
    cached &&
    cached.board.key === key &&
    now - cached.fetchedAt < PRODUCT.leaderboard.refreshMin * 60_000
  ) {
    return 'fresh';
  }

  let board: LeaderboardBoard | null;
  try {
    board = parseLeaderboardBoard(await (options.fetchBoard ?? fetchLeaderboardBoard)(period, key, metric), {
      period,
      key,
      metric,
    });
  } catch {
    return 'offline';
  }
  if (!board) return 'offline';

  let mine: MyLeaderboardRank | null = null;
  try {
    mine = parseMyRank(await (options.fetchMine ?? fetchMyLeaderboardRank)(period, key, metric));
  } catch {
    // Signed out or the account call failed: the board is still worth showing.
  }

  const membership = await getLeaderboardMembership(db);
  await db.transaction(async (tx) => {
    const caches = await getLeaderboardCaches(tx);
    caches[cacheKey] = { fetchedAt: now, board, mine };
    await appStateRepo.set(tx, APP_STATE_KEYS.leaderboardBoards, caches, now);
    if (mine && (mine.me !== null) !== membership.joined) {
      const joined = mine.me !== null;
      await appStateRepo.set(
        tx,
        APP_STATE_KEYS.leaderboard,
        joined ? { ...membership, joined, playerId: mine.me?.playerId ?? null } : { ...NOT_JOINED },
        now,
      );
    }
  });
  dataEvents.emit('leaderboard');
  return 'updated';
}

// --- Demo --------------------------------------------------------------------------------------

export const DEMO_ME_ID = 'demo-me';

/** Demo database: fictional players around this device's own measured activity. */
export async function loadDemoLeaderboard(
  db: SqlDb,
  clock: Clock,
  period: LeaderboardPeriod,
  metric: LeaderboardMetric,
  deps: SnapshotDeps = {},
): Promise<{ board: LeaderboardBoard; me: LeaderboardEntry | null }> {
  const today = toLocalDate(clock.now());
  const [stats, profile, xp] = await Promise.all([loadLeaderboardSnapshot(db, clock, deps), getProfile(db), totalXp(db)]);
  const own = stats.find((item) => item.period === period);
  const players = demoLeaderboardPlayers(period, today, PRODUCT.leaderboard.demoPlayers);
  const meRow = own
    ? entryFromStats(own, {
        playerId: DEMO_ME_ID,
        pseudo: profile?.displayName ?? PRODUCT.demo.displayName,
        totalXp: Math.max(0, Math.floor(xp)),
        avatarUrl: profile?.avatarUri ?? null,
      })
    : null;
  const ranked = rankEntries(meRow ? [...players, meRow] : players, metric);
  return {
    board: { period, key: leaderboardPeriodKey(period, today), metric, total: ranked.length, entries: ranked },
    me: ranked.find((entry) => entry.playerId === DEMO_ME_ID) ?? null,
  };
}
