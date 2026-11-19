// Sync protocol: devices push their changed rows and pull other devices' rows past a cursor.
// Storage is the generic `sync_records` table (server/db/migrations/001_sync_records.sql).

export const MAX_PUSH_CHANGES = 500;
export const MAX_PULL_CHANGES = 500;
const MAX_ROW_BYTES = 64 * 1024;
const TABLE_RE = /^[a-z][a-z0-9_]{0,63}$/;
const DEVICE_RE = /^[a-zA-Z0-9-]{8,64}$/;

/** Minimal `pg` surface, so the queries run on a Pool, a PoolClient or a test double. */
export interface Queryable {
  query<R = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: R[] }>;
}

export interface PushChange {
  table: string;
  rowKey: string;
  changedAt: number;
  row: Record<string, unknown> | null;
}

export interface PushBody {
  deviceId: string;
  changes: PushChange[];
}

export interface PulledChange extends PushChange {
  seq: number;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function parseDeviceId(value: unknown): Parsed<string> {
  return typeof value === 'string' && DEVICE_RE.test(value)
    ? { ok: true, value }
    : { ok: false, error: 'invalid deviceId' };
}

export function parsePushBody(body: unknown): Parsed<PushBody> {
  if (!isRecord(body)) return { ok: false, error: 'body must be an object' };
  const device = parseDeviceId(body.deviceId);
  if (!device.ok) return device;
  if (!Array.isArray(body.changes)) return { ok: false, error: 'changes must be an array' };
  if (body.changes.length > MAX_PUSH_CHANGES) return { ok: false, error: `at most ${MAX_PUSH_CHANGES} changes` };

  const changes: PushChange[] = [];
  for (const [i, c] of body.changes.entries()) {
    if (!isRecord(c)) return { ok: false, error: `changes[${i}] must be an object` };
    const { table, rowKey, changedAt, row } = c;
    if (typeof table !== 'string' || !TABLE_RE.test(table)) return { ok: false, error: `changes[${i}].table invalid` };
    if (typeof rowKey !== 'string' || rowKey.length === 0 || rowKey.length > 512) {
      return { ok: false, error: `changes[${i}].rowKey invalid` };
    }
    if (typeof changedAt !== 'number' || !Number.isSafeInteger(changedAt) || changedAt <= 0) {
      return { ok: false, error: `changes[${i}].changedAt invalid` };
    }
    if (row !== null && !isRecord(row)) return { ok: false, error: `changes[${i}].row must be an object or null` };
    if (row && JSON.stringify(row).length > MAX_ROW_BYTES) return { ok: false, error: `changes[${i}].row too large` };
    changes.push({ table, rowKey, changedAt, row });
  }
  return { ok: true, value: { deviceId: device.value, changes } };
}

export function parsePullQuery(since: string | undefined, limit: string | undefined): Parsed<{ since: number; limit: number }> {
  const s = since === undefined ? 0 : Number(since);
  const l = limit === undefined ? MAX_PULL_CHANGES : Number(limit);
  if (!Number.isSafeInteger(s) || s < 0) return { ok: false, error: 'invalid since' };
  if (!Number.isSafeInteger(l) || l < 1 || l > MAX_PULL_CHANGES) return { ok: false, error: 'invalid limit' };
  return { ok: true, value: { since: s, limit: l } };
}

/**
 * Stores the changes, last write wins per row on `changedAt` (a tie goes to the incoming change).
 * The caller holds the user's advisory lock, so one user's pushes commit in `server_seq` order
 * and a pull cursor never skips a row.
 */
export async function pushChanges(db: Queryable, userId: string, body: PushBody): Promise<{ applied: number }> {
  if (body.changes.length === 0) return { applied: 0 };
  // Duplicates of a row in one batch would make ON CONFLICT fail: keep the latest.
  const latest = new Map<string, PushChange>();
  for (const c of body.changes) {
    const id = `${c.table}\u0000${c.rowKey}`;
    const prev = latest.get(id);
    if (!prev || prev.changedAt <= c.changedAt) latest.set(id, c);
  }
  const changes = [...latest.values()];
  const { rows } = await db.query<{ n: string }>(
    `WITH incoming AS (
       SELECT * FROM unnest($2::text[], $3::text[], $4::jsonb[], $5::bigint[])
         AS t(table_name, row_id, data, updated_at)
     ), upserted AS (
       INSERT INTO sync_records (user_id, table_name, row_id, data, deleted, updated_at, device_id)
       SELECT $1, table_name, row_id, data, data IS NULL, updated_at, $6 FROM incoming
       ON CONFLICT (user_id, table_name, row_id) DO UPDATE SET
         data = EXCLUDED.data,
         deleted = EXCLUDED.deleted,
         updated_at = EXCLUDED.updated_at,
         device_id = EXCLUDED.device_id,
         server_seq = nextval('sync_server_seq'),
         received_at = now()
       WHERE sync_records.updated_at <= EXCLUDED.updated_at
       RETURNING 1
     )
     SELECT count(*)::text AS n FROM upserted`,
    [
      userId,
      changes.map((c) => c.table),
      changes.map((c) => c.rowKey),
      changes.map((c) => (c.row === null ? null : JSON.stringify(c.row))),
      changes.map((c) => c.changedAt),
      body.deviceId,
    ],
  );
  return { applied: Number(rows[0]?.n ?? 0) };
}

/**
 * Rows changed after `since`, oldest first. Rows this device wrote last are skipped (it already
 * has them) but still move the cursor.
 */
export async function pullChanges(
  db: Queryable,
  userId: string,
  deviceId: string,
  since: number,
  limit: number,
): Promise<{ changes: PulledChange[]; nextSince: number; hasMore: boolean }> {
  const { rows } = await db.query<{
    table_name: string;
    row_id: string;
    data: Record<string, unknown> | null;
    updated_at: string;
    device_id: string;
    server_seq: string;
  }>(
    `SELECT table_name, row_id, data, updated_at, device_id, server_seq
       FROM sync_records
      WHERE user_id = $1 AND server_seq > $2
      ORDER BY server_seq
      LIMIT $3`,
    [userId, since, limit],
  );
  const changes = rows
    .filter((r) => r.device_id !== deviceId)
    .map((r) => ({
      table: r.table_name,
      rowKey: r.row_id,
      row: r.data,
      changedAt: Number(r.updated_at),
      seq: Number(r.server_seq),
    }));
  const last = rows[rows.length - 1];
  return { changes, nextSince: last ? Number(last.server_seq) : since, hasMore: rows.length === limit };
}
