import type { SqlDb, SqlParam } from '../SqlDb';
import { SYNCED_TABLES, syncRepo } from './syncOutbox';

/** A row received from the server: its content, or `null` when another device deleted it. */
export interface RemoteChange {
  table: string;
  rowKey: string;
  changedAt: number;
  row: Record<string, unknown> | null;
}

/**
 * Unique constraints besides the primary key. Two devices can create "the same" row under two
 * ids (a habit's occurrence for a day, a category name…): the remote row wins, references to the
 * local duplicate are moved to it and the duplicate is deleted, both queued for push so every
 * device converges. Checked against the schema by tests; `sessions.active_slot` and the open
 * pause index are left out because running sessions are never synced.
 */
export const NATURAL_KEYS: Readonly<
  Record<string, readonly { columns: readonly string[]; where: string; applies?: (row: Record<string, unknown>) => boolean }[]>
> = {
  categories: [
    { columns: ['name'], where: 'name = ? COLLATE NOCASE AND archived_at IS NULL', applies: (r) => r.archived_at == null },
  ],
  habit_occurrences: [{ columns: ['habit_id', 'local_date'], where: 'habit_id = ? AND local_date = ?' }],
  daily_goal_versions: [{ columns: ['weekday', 'effective_from'], where: 'weekday = ? AND effective_from = ?' }],
  xp_transactions: [{ columns: ['source_key'], where: 'source_key = ?' }],
  wallets: [{ columns: ['currency'], where: 'currency = ?' }],
  wallet_transactions: [{ columns: ['source_key'], where: 'source_key = ?' }],
  session_corrections: [{ columns: ['session_id', 'revision'], where: 'session_id = ? AND revision = ?' }],
  why_domains: [{ columns: ['name'], where: 'name = ? COLLATE NOCASE' }],
  why_objectives: [{ columns: ['domain_id', 'title'], where: 'domain_id = ? AND title = ? COLLATE NOCASE' }],
};

const TABLE_ORDER = Object.keys(SYNCED_TABLES);

interface Column {
  name: string;
  notnull: boolean;
  pk: number;
}

interface ForeignKey {
  child: string;
  column: string;
  parent: string;
  parentColumn: string;
  nullable: boolean;
}

interface Schema {
  columns: Map<string, Column[]>;
  /** Foreign keys of every table, by child table. */
  foreignKeys: ForeignKey[];
}

async function readSchema(tx: SqlDb): Promise<Schema> {
  const tables = await tx.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  );
  const columns = new Map<string, Column[]>();
  const foreignKeys: ForeignKey[] = [];
  for (const { name } of tables) {
    const cols = await tx.all<{ name: string; notnull: number; pk: number }>(`PRAGMA table_info(${name})`);
    columns.set(name, cols.map((c) => ({ name: c.name, notnull: c.notnull === 1, pk: c.pk })));
    const fks = await tx.all<{ table: string; from: string; to: string | null }>(`PRAGMA foreign_key_list(${name})`);
    for (const fk of fks) {
      foreignKeys.push({
        child: name,
        column: fk.from,
        parent: fk.table,
        parentColumn: fk.to ?? 'id',
        nullable: !cols.find((c) => c.name === fk.from)?.notnull,
      });
    }
  }
  return { columns, foreignKeys };
}

const toParam = (value: unknown): SqlParam => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return JSON.stringify(value);
};

/** Runs `fn` with tracking on, so its writes are queued for push (we are inside `applyingRemote`). */
async function tracked(tx: SqlDb, fn: () => Promise<void>): Promise<void> {
  await tx.run('UPDATE sync_meta SET applying = 0 WHERE id = 1');
  await fn();
  await tx.run('UPDATE sync_meta SET applying = 1 WHERE id = 1');
}

/**
 * Folds local rows that duplicate `row` on a natural key into the remote id. Returns the row to
 * write under that id: the remote one, or the local content when it was edited more recently
 * (`updated_at`), in which case it is queued so the other devices get it too.
 */
async function mergeDuplicates(
  tx: SqlDb,
  schema: Schema,
  table: string,
  row: Record<string, unknown>,
): Promise<{ row: Record<string, unknown>; track: boolean }> {
  const keys = NATURAL_KEYS[table];
  const pk = SYNCED_TABLES[table];
  if (!keys || pk?.length !== 1 || pk[0] === undefined) return { row, track: false };
  const pkCol = pk[0];
  const remoteId = row[pkCol];
  let result = { row, track: false };
  for (const key of keys) {
    if (key.applies && !key.applies(row)) continue;
    const params = key.columns.map((c) => toParam(row[c]));
    const dupes = await tx.all<Record<string, unknown>>(
      `SELECT * FROM ${table} WHERE ${key.where} AND ${pkCol} IS NOT ?`,
      [...params, toParam(remoteId)],
    );
    for (const local of dupes) {
      await tracked(tx, async () => {
        for (const fk of schema.foreignKeys) {
          if (fk.parent !== table || fk.parentColumn !== pkCol) continue;
          await tx.run(`UPDATE ${fk.child} SET ${fk.column} = ? WHERE ${fk.column} = ?`, [
            toParam(remoteId),
            toParam(local[pkCol]),
          ]);
        }
        await tx.run(`DELETE FROM ${table} WHERE ${pkCol} = ?`, [toParam(local[pkCol])]);
      });
      if (typeof local.updated_at === 'number' && local.updated_at > Number(result.row.updated_at ?? 0)) {
        result = { row: { ...local, [pkCol]: remoteId }, track: true };
      }
    }
  }
  return result;
}

async function upsert(tx: SqlDb, schema: Schema, table: string, row: Record<string, unknown>): Promise<void> {
  const cols = (schema.columns.get(table) ?? []).filter((c) => c.name in row);
  const pk = SYNCED_TABLES[table] ?? [];
  if (cols.length === 0) return;
  const names = cols.map((c) => c.name);
  const updates = names.filter((n) => !pk.includes(n)).map((n) => `${n} = excluded.${n}`);
  await tx.run(
    `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})
     ON CONFLICT (${pk.join(', ')}) DO ${updates.length ? `UPDATE SET ${updates.join(', ')}` : 'NOTHING'}`,
    names.map((n) => toParam(row[n])),
  );
}

/**
 * After a batch, rows may point at a parent another device deleted. Nullable links are cleared,
 * other orphans are deleted; both are queued so the server ends up consistent too.
 */
async function repairOrphans(tx: SqlDb, schema: Schema): Promise<void> {
  const broken = await tx.all<{ table: string; parent: string; fkid: number }>('PRAGMA foreign_key_check');
  const seen = new Set<string>();
  for (const v of broken) {
    const fks = await tx.all<{ id: number; from: string }>(`PRAGMA foreign_key_list(${v.table})`);
    const from = fks.find((f) => f.id === v.fkid)?.from;
    const fk = schema.foreignKeys.find((f) => f.child === v.table && f.column === from);
    if (!fk || seen.has(`${fk.child}.${fk.column}`)) continue;
    seen.add(`${fk.child}.${fk.column}`);
    const orphan = `${fk.column} IS NOT NULL AND ${fk.column} NOT IN (SELECT ${fk.parentColumn} FROM ${fk.parent})`;
    await tracked(tx, async () => {
      await tx.run(
        fk.nullable ? `UPDATE ${fk.child} SET ${fk.column} = NULL WHERE ${orphan}` : `DELETE FROM ${fk.child} WHERE ${orphan}`,
      );
    });
  }
}

const isActiveSession = (table: string, row: Record<string, unknown> | null) =>
  table === 'sessions' && (row?.status === 'running' || row?.status === 'paused');

/**
 * Writes rows from other devices into the local database in one transaction, without queueing
 * them back. A row with a newer local change still waiting to be pushed is skipped (the push
 * will win on the server). Returns the tables touched, for UI refresh.
 */
export async function applyRemoteChanges(db: SqlDb, changes: readonly RemoteChange[]): Promise<Set<string>> {
  const touched = new Set<string>();
  if (changes.length === 0) return touched;
  await syncRepo.applyingRemote(db, async (tx) => {
    await tx.exec('PRAGMA defer_foreign_keys = ON');
    const schema = await readSchema(tx);
    const order = (t: string) => TABLE_ORDER.indexOf(t);
    const upserts = changes.filter((c) => c.row !== null).sort((a, b) => order(a.table) - order(b.table));
    const deletes = changes.filter((c) => c.row === null).sort((a, b) => order(b.table) - order(a.table));

    for (const change of [...upserts, ...deletes]) {
      const pk = SYNCED_TABLES[change.table];
      if (!pk || isActiveSession(change.table, change.row)) continue;
      const pending = await tx.get<{ changed_at: number }>(
        'SELECT MAX(changed_at) AS changed_at FROM sync_outbox WHERE table_name = ? AND row_key = ?',
        [change.table, change.rowKey],
      );
      if (pending?.changed_at != null && pending.changed_at > change.changedAt) continue;

      if (change.row) {
        const merged = await mergeDuplicates(tx, schema, change.table, change.row);
        if (merged.track) await tracked(tx, () => upsert(tx, schema, change.table, merged.row));
        else await upsert(tx, schema, change.table, merged.row);
      } else {
        const values = (JSON.parse(change.rowKey) as unknown[]).map(toParam);
        await tx.run(`DELETE FROM ${change.table} WHERE ${pk.map((c) => `${c} = ?`).join(' AND ')}`, values);
      }
      touched.add(change.table);
    }
    await repairOrphans(tx, schema);
  });
  return touched;
}
