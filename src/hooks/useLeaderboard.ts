import { useCallback, useEffect, useRef, useState } from 'react';

import { getProfile } from '../db/repositories';
import type { SqlDb } from '../db/SqlDb';
import type { LeaderboardBoard, LeaderboardEntry, LeaderboardMetric, LeaderboardPeriod } from '../domain/leaderboard';
import { type BlockedPlayer, hideBlocked } from '../domain/leaderboardModeration';
import type { Profile } from '../domain/types';
import { systemClock } from '../services/clock';
import {
  boardCacheKey,
  getLeaderboardCaches,
  getLeaderboardMembership,
  type LeaderboardMembership,
  loadDemoLeaderboard,
  pushLeaderboard,
  refreshLeaderboard,
} from '../services/leaderboardService';
import { getBlockedPlayers } from '../services/leaderboardModerationService';
import { useAccount } from './useAccount';
import { useDatabaseMode } from './useDatabaseMode';
import { useDb } from './useDb';
import { useQuery } from './useQuery';

export type LeaderboardNetwork = 'loading' | 'ready' | 'offline';

export interface LeaderboardView {
  isDemo: boolean;
  /** Undefined while the account loads; demo mode counts as signed in. */
  signedIn: boolean | undefined;
  membership: LeaderboardMembership | undefined;
  board: LeaderboardBoard | null;
  /** The player's own row, when they are ranked on this board. */
  me: LeaderboardEntry | null;
  fetchedAt: number | null;
  network: LeaderboardNetwork;
  /** The local profile (name and photo shown before joining). */
  profile: Profile | null;
  /** Players blocked on this phone; they are already left out of `board`. */
  blocked: BlockedPlayer[];
  refresh: () => void;
}

interface Stored {
  blocked: BlockedPlayer[];
  membership: LeaderboardMembership;
  board: LeaderboardBoard | null;
  me: LeaderboardEntry | null;
  fetchedAt: number | null;
}

const DEMO_MEMBERSHIP: LeaderboardMembership = {
  joined: true,
  sharePhoto: true,
  playerId: null,
  lastPushAt: null,
  avatarVersion: null,
};

/** One board of the world leaderboard: the cached copy at once, then the server's. */
export function useLeaderboard(period: LeaderboardPeriod, metric: LeaderboardMetric): LeaderboardView {
  const db = useDb();
  const { isDemo } = useDatabaseMode();
  const { account } = useAccount();

  const load = useCallback(
    async (database: SqlDb): Promise<Stored> => {
      if (isDemo) {
        const demo = await loadDemoLeaderboard(database, systemClock, period, metric);
        return { blocked: [], membership: DEMO_MEMBERSHIP, board: demo.board, me: demo.me, fetchedAt: null };
      }
      const [membership, caches, blocked] = await Promise.all([
        getLeaderboardMembership(database),
        getLeaderboardCaches(database),
        getBlockedPlayers(database),
      ]);
      const cached = caches[boardCacheKey(period, metric)];
      return {
        blocked,
        membership,
        board: cached?.board ?? null,
        me: cached?.mine?.me ?? null,
        fetchedAt: cached?.fetchedAt ?? null,
      };
    },
    [isDemo, period, metric],
  );
  const { data } = useQuery(['leaderboard', 'sessions', 'profile', 'xp'], load, `leaderboard:${isDemo}:${period}:${metric}`);
  const profile = useQuery(['profile'], getProfile).data ?? null;

  // Opening the screen sends a fresh row once, so the player sees their real rank; a sent row or a
  // retry reads the board again past its freshness window.
  const [pushTick, setPushTick] = useState(0);
  const [retryTick, setRetryTick] = useState(0);
  useEffect(() => {
    if (isDemo) return;
    let alive = true;
    pushLeaderboard(db, systemClock, { force: true }).then(
      (outcome) => {
        if (alive && outcome === 'sent') setPushTick((n) => n + 1);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [db, isDemo]);

  // The account changing (signed in or out) changes "me": read the board again.
  const accountKey = account === undefined ? 'loading' : (account?.email ?? 'none');
  const ticks = pushTick + retryTick;
  const requestKey = `${period}:${metric}:${accountKey}:${ticks}`;
  const forcedTicks = useRef(0);
  const [result, setResult] = useState<{ key: string; network: LeaderboardNetwork } | null>(null);
  useEffect(() => {
    if (isDemo) return;
    let alive = true;
    const force = ticks !== forcedTicks.current;
    forcedTicks.current = ticks;
    refreshLeaderboard(db, systemClock, period, metric, { force })
      .then(
        (outcome): LeaderboardNetwork => (outcome === 'offline' ? 'offline' : 'ready'),
        (): LeaderboardNetwork => 'offline',
      )
      .then((network) => {
        if (alive) setResult({ key: requestKey, network });
      });
    return () => {
      alive = false;
    };
  }, [db, isDemo, period, metric, ticks, requestKey]);
  const network: LeaderboardNetwork = isDemo ? 'ready' : result?.key === requestKey ? result.network : 'loading';

  const refresh = useCallback(() => setRetryTick((n) => n + 1), []);

  return {
    isDemo,
    signedIn: isDemo ? true : account === undefined ? undefined : account !== null,
    membership: data?.membership,
    board: data?.board ? { ...data.board, entries: hideBlocked(data.board.entries, data.blocked) } : null,
    me: data?.me ?? null,
    fetchedAt: data?.fetchedAt ?? null,
    network,
    profile,
    blocked: data?.blocked ?? [],
    refresh,
  };
}
