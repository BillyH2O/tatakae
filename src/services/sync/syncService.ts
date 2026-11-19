import type { SqlDb } from '../../db/SqlDb';
import { applyRemoteChanges, type RemoteChange } from '../../db/repositories/syncApply';
import { type OutboxChange, syncRepo } from '../../db/repositories/syncOutbox';
import type { Clock } from '../clock';
import { dataEvents } from '../dataEvents';

/** Server side of the sync (`server/api`), injected so tests run without network. */
export interface SyncTransport {
  push(body: { deviceId: string; changes: OutboxChange[] }): Promise<{ applied: number }>;
  pull(since: number, deviceId: string): Promise<{ changes: RemoteChange[]; nextSince: number; hasMore: boolean }>;
}

export interface SyncResult {
  pushed: number;
  pulled: number;
}

const PUSH_BATCH = 500;
const SESSION_CHILDREN = new Set(['session_pauses', 'session_day_segments', 'focus_ratings']);

/**
 * A running session (and its pauses, segments, rating) waits on this device until it is
 * finished: other devices only ever see final sessions.
 */
async function isHeldBack(db: SqlDb, change: OutboxChange): Promise<boolean> {
  if (!change.row) return false;
  if (change.table === 'sessions') return change.row.status === 'running' || change.row.status === 'paused';
  if (!SESSION_CHILDREN.has(change.table)) return false;
  const session = await db.get<{ status: string }>('SELECT status FROM sessions WHERE id = ?', [
    String(change.row.session_id),
  ]);
  return session?.status === 'running' || session?.status === 'paused';
}

async function push(db: SqlDb, transport: SyncTransport, deviceId: string): Promise<number> {
  const upTo = await syncRepo.lastOutboxId(db);
  let pushed = 0;
  for (;;) {
    const batch = await syncRepo.readOutbox(db, PUSH_BATCH, upTo);
    if (batch.lastId === 0) return pushed;
    const send: OutboxChange[] = [];
    const held: OutboxChange[] = [];
    for (const change of batch.changes) ((await isHeldBack(db, change)) ? held : send).push(change);
    if (send.length > 0) await transport.push({ deviceId, changes: send });
    await db.transaction(async (tx) => {
      await syncRepo.ackOutbox(tx, batch.lastId);
      await syncRepo.requeue(tx, held);
    });
    pushed += send.length;
  }
}

async function pull(db: SqlDb, transport: SyncTransport, deviceId: string, clock: Clock): Promise<number> {
  const { lastPulledSeq } = await syncRepo.getMeta(db);
  const changes: RemoteChange[] = [];
  let since = lastPulledSeq;
  for (;;) {
    const page = await transport.pull(since, deviceId);
    changes.push(...page.changes);
    since = page.nextSince;
    if (!page.hasMore) break;
  }
  // All pages in one transaction: a child row may come pages before its parent.
  const touched = await applyRemoteChanges(db, changes);
  await syncRepo.setPulled(db, since, clock.now());
  if (touched.size > 0) {
    dataEvents.emit('sessions', 'quests', 'goals', 'profile', 'categories', 'xp', 'wallet', 'settings', 'why', 'journal');
  }
  return changes.length;
}

const inFlight = new WeakMap<SqlDb, Promise<SyncResult>>();

/**
 * Pushes local changes, then pulls the other devices' ones. No-op while sync is disabled; a call
 * made while a sync is running joins it.
 */
export function runSync(db: SqlDb, transport: SyncTransport, clock: Clock): Promise<SyncResult> {
  const running = inFlight.get(db);
  if (running) return running;
  const task = (async () => {
    const meta = await syncRepo.getMeta(db);
    if (!meta.enabled) return { pushed: 0, pulled: 0 };
    const pushed = await push(db, transport, meta.deviceId);
    const pulled = await pull(db, transport, meta.deviceId, clock);
    return { pushed, pulled };
  })().finally(() => inFlight.delete(db));
  inFlight.set(db, task);
  return task;
}

/** Links this database to the signed-in account: queues all local data, then syncs. */
export async function enableSync(db: SqlDb, transport: SyncTransport, clock: Clock): Promise<SyncResult> {
  await db.transaction((tx) => syncRepo.setEnabled(tx, true, clock.now()));
  return runSync(db, transport, clock);
}

/** Stops tracking. Local data stays; the cloud copy stays too. */
export async function disableSync(db: SqlDb, clock: Clock): Promise<void> {
  await db.transaction((tx) => syncRepo.setEnabled(tx, false, clock.now()));
}
