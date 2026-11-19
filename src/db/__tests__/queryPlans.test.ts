/** @jest-environment node */
import type { SqlDb, SqlParam } from '../SqlDb';
import { asLocalDate as d } from '../../domain/time/localDate';
import { createMigratedDb, T0 } from '../../test/factories';
import {
  deleteFuturePendingOccurrences,
  listCountedSessionsStartedBetween,
  listFocusByCategory,
  listFocusByCategoryBetween,
  listFocusByDay,
  listHabitFocusSessions,
  listOccurrencesBetween,
  listOccurrencesForDate,
  listOccurrencesForHabit,
  listQuestFocusForDay,
  listRadarSessions,
  listSessionHistory,
  xpForSession,
} from '../repositories';

/**
 * Tables that grow with every day of use. A read on the screens' hot paths must reach them
 * through an index, never by reading the whole table (that cost grows with the player's history).
 */
const GROWING = ['sessions', 'session_day_segments', 'habit_occurrences', 'xp_transactions', 'session_pauses'];

type Plan = { sql: string; details: string[] };

/** Records the query plan of every read made through it. */
async function withPlans(run: (db: SqlDb) => Promise<unknown>): Promise<Plan[]> {
  const db = await createMigratedDb();
  const plans: Plan[] = [];
  const explain = (sql: string, params: readonly SqlParam[] = []) => {
    if (!/^\s*(SELECT|WITH|DELETE|UPDATE)/i.test(sql)) return;
    const rows = db.raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...params) as { detail: string }[];
    plans.push({ sql: sql.replace(/\s+/g, ' ').trim(), details: rows.map((r) => r.detail) });
  };
  const spy: SqlDb = {
    ...db,
    run: (sql, params) => (explain(sql, params), db.run(sql, params)),
    get: (sql, params) => (explain(sql, params), db.get(sql, params)),
    all: (sql, params) => (explain(sql, params), db.all(sql, params)),
    exec: (sql) => db.exec(sql),
    transaction: (fn) => db.transaction(fn),
  };
  await run(spy);
  return plans;
}

/** `SCAN <table>` (or `SCAN <alias>` of a growing table) with no index is a full read. */
function fullScans(plans: Plan[]): string[] {
  const out: string[] = [];
  for (const { sql, details } of plans) {
    const aliases = new Map<string, string>();
    for (const m of sql.matchAll(/\b(?:FROM|JOIN)\s+(\w+)(?:\s+(?:AS\s+)?(\w+))?/gi)) {
      const table = m[1]!.toLowerCase();
      aliases.set(table, table);
      const alias = m[2]?.toLowerCase();
      if (alias && !/^(where|on|join|left|inner|group|order|limit|using)$/.test(alias)) aliases.set(alias, table);
    }
    for (const detail of details) {
      const m = /^SCAN (\w+)(.*)$/.exec(detail);
      if (!m || /USING (COVERING )?INDEX/.test(m[2]!)) continue;
      const table = aliases.get(m[1]!.toLowerCase()) ?? m[1]!.toLowerCase();
      if (GROWING.includes(table)) out.push(`${detail}  <-  ${sql.slice(0, 120)}`);
    }
  }
  return out;
}

const DAY = d('2026-10-22');
const WEEK_END = d('2026-10-28');

describe('query plans on the hot read paths', () => {
  it('flags a read of a whole growing table', async () => {
    const plans = await withPlans((db) => db.all('SELECT s.id FROM sessions s WHERE s.focused_sec > 0'));
    expect(fullScans(plans)).toHaveLength(1);
  });

  it('flags the habit lookup without the session-occurrence index', async () => {
    const plans = await withPlans(async (db) => {
      await db.exec('DROP INDEX ix_sessions_occurrence');
      await listHabitFocusSessions(db, 'h1', 20);
      await deleteFuturePendingOccurrences(db, 'h1', DAY, 1);
    });
    expect(fullScans(plans).length).toBeGreaterThan(0);
  });

  it.each<[string, (db: SqlDb) => Promise<unknown>]>([
    ['day focus (Home)', (db) => listFocusByDay(db, DAY, WEEK_END)],
    ['category focus (Home)', (db) => listFocusByCategory(db, DAY)],
    ['quest focus of the day (Quests)', (db) => listQuestFocusForDay(db, DAY)],
    ['occurrences of a day (Quests)', (db) => listOccurrencesForDate(db, DAY)],
    ['occurrences of a week (calendar)', (db) => listOccurrencesBetween(db, DAY, WEEK_END)],
    ['occurrences of a habit (habit detail)', (db) => listOccurrencesForHabit(db, 'h1')],
    ['focus sessions of a habit (habit detail)', (db) => listHabitFocusSessions(db, 'h1', 20)],
    ['counted sessions (Stats)', (db) => listCountedSessionsStartedBetween(db, T0, T0 + 7 * 86_400_000)],
    ['category focus (Stats)', (db) => listFocusByCategoryBetween(db, DAY, WEEK_END)],
    ['radar sessions (Stats)', (db) => listRadarSessions(db, T0, T0 + 7 * 86_400_000)],
    ['session history', (db) => listSessionHistory(db, 30)],
    ['xp of a session (summary)', (db) => xpForSession(db, 's1')],
    ['habit schedule change', (db) => deleteFuturePendingOccurrences(db, 'h1', DAY, 1)],
  ])('%s reads growing tables through an index', async (_name, run) => {
    expect(fullScans(await withPlans(run))).toEqual([]);
  });
});
