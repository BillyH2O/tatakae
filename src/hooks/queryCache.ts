import type { SqlDb } from '../db/SqlDb';
import { type DataTopic, dataEvents } from '../services/dataEvents';

export interface QuerySnapshot<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
}

export type QueryFetcher<T> = (db: SqlDb) => Promise<T>;

/**
 * Identifies one read. By default the fetcher itself, so every caller of the same module-level
 * function shares one result. A string key shares a parameterized read; it must encode every input
 * of the fetcher (`questContext:2026-11-06`).
 */
export type QueryKey = string | QueryFetcher<unknown>;

export const LOADING_SNAPSHOT: QuerySnapshot<never> = Object.freeze({ data: undefined, error: null, loading: true });

/** A result nobody watches is kept this long, so a screen swapped in right away reuses it. */
const IDLE_KEEP_MS = 1000;

interface Subscriber<T> {
  topics: readonly DataTopic[];
  active: boolean;
  listener: (snapshot: QuerySnapshot<T>) => void;
}

interface Entry<T> {
  key: QueryKey;
  fetcher: QueryFetcher<T>;
  snapshot: QuerySnapshot<T>;
  subscribers: Set<Subscriber<T>>;
  topics: Set<DataTopic>;
  inFlight: boolean;
  /** A write landed while the read was running: its result is outdated, read again. */
  rerun: boolean;
  /** A write landed while every subscriber was hidden: read again when one is shown. */
  stale: boolean;
  idleTimer: ReturnType<typeof setTimeout> | null;
}

const caches = new Map<SqlDb, Map<QueryKey, Entry<unknown>>>();
let unsubscribeEvents: (() => void) | null = null;

function entryOf<T>(db: SqlDb, key: QueryKey): Entry<T> | undefined {
  return caches.get(db)?.get(key) as Entry<T> | undefined;
}

function evict(db: SqlDb, entry: Entry<unknown>): void {
  if (entry.idleTimer) clearTimeout(entry.idleTimer);
  entry.idleTimer = null;
  const cache = caches.get(db);
  if (cache?.get(entry.key) !== entry) return;
  cache.delete(entry.key);
  if (cache.size === 0) caches.delete(db);
}

function settle<T>(db: SqlDb, entry: Entry<T>, next: QuerySnapshot<T>): void {
  entry.inFlight = false;
  if (entry.rerun) {
    entry.rerun = false;
    if (entry.subscribers.size > 0) run(db, entry);
    else evict(db, entry as Entry<unknown>);
    return;
  }
  entry.snapshot = next;
  for (const subscriber of [...entry.subscribers]) subscriber.listener(next);
}

function run<T>(db: SqlDb, entry: Entry<T>): void {
  if (entry.inFlight) {
    entry.rerun = true;
    return;
  }
  entry.inFlight = true;
  entry.stale = false;
  entry.fetcher(db).then(
    (data) => settle(db, entry, { data, error: null, loading: false }),
    (error: unknown) =>
      settle(db, entry, {
        data: entry.snapshot.data,
        error: error instanceof Error ? error : new Error(String(error)),
        loading: false,
      }),
  );
}

/** After a write: shown reads run again once, hidden ones wait until they are shown. */
function invalidate(topics: readonly DataTopic[]): void {
  for (const [db, cache] of [...caches]) {
    for (const entry of [...cache.values()]) {
      if (!topics.some((topic) => entry.topics.has(topic))) continue;
      if (entry.subscribers.size === 0) evict(db, entry);
      else if ([...entry.subscribers].some((subscriber) => subscriber.active)) run(db, entry);
      else entry.stale = true;
    }
  }
}

/** The settled result already cached for `key`, if any (first render of a new subscriber). */
export function peekQuery<T>(db: SqlDb, key: QueryKey): QuerySnapshot<T> {
  const snapshot = entryOf<T>(db, key)?.snapshot;
  return snapshot && !snapshot.loading ? snapshot : LOADING_SNAPSHOT;
}

/**
 * Watches one read. The listener gets the cached result right away when there is one, then every
 * new result. The read runs when nothing usable is cached, after a write on one of `topics` while
 * a subscriber is `active`, and when a hidden subscriber with an outdated result becomes active.
 */
export function subscribeQuery<T>(
  db: SqlDb,
  key: QueryKey,
  fetcher: QueryFetcher<T>,
  topics: readonly DataTopic[],
  active: boolean,
  listener: (snapshot: QuerySnapshot<T>) => void,
): () => void {
  unsubscribeEvents ??= dataEvents.subscribe(invalidate);
  let cache = caches.get(db);
  if (!cache) {
    cache = new Map();
    caches.set(db, cache);
  }
  let entry = cache.get(key) as Entry<T> | undefined;
  if (!entry) {
    entry = {
      key,
      fetcher,
      snapshot: LOADING_SNAPSHOT,
      subscribers: new Set(),
      topics: new Set(),
      inFlight: false,
      rerun: false,
      stale: false,
      idleTimer: null,
    };
    cache.set(key, entry as Entry<unknown>);
  }
  if (entry.idleTimer) {
    clearTimeout(entry.idleTimer);
    entry.idleTimer = null;
  }

  const subscriber: Subscriber<T> = { topics, active, listener };
  entry.subscribers.add(subscriber);
  for (const topic of topics) entry.topics.add(topic);

  const { snapshot } = entry;
  if (!snapshot.loading) listener(snapshot);
  const unusable = snapshot.loading || snapshot.error !== null;
  if ((unusable && !entry.inFlight) || (entry.stale && active)) run(db, entry);

  const watched = entry;
  return () => {
    watched.subscribers.delete(subscriber);
    if (watched.subscribers.size > 0 || entryOf(db, key) !== watched) return;
    watched.idleTimer = setTimeout(() => evict(db, watched as Entry<unknown>), IDLE_KEEP_MS);
  };
}

/** Runs the read for `key` again now, whatever the visibility of its subscribers. */
export function refetchQuery(db: SqlDb, key: QueryKey): void {
  const entry = entryOf(db, key);
  if (entry) run(db, entry);
}
