/** @jest-environment node */
import { MAX_PUSH_CHANGES, parsePullQuery, parsePushBody, pullChanges, pushChanges, type Queryable } from '../sync';

const DEVICE = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
const change = (over: Record<string, unknown> = {}) => ({
  table: 'categories',
  rowKey: '["c1"]',
  changedAt: 1_000,
  row: { id: 'c1', name: 'Work' },
  ...over,
});

function recorder(rows: Record<string, unknown>[] = []) {
  const calls: { text: string; params: unknown[] }[] = [];
  const db: Queryable = {
    query: async <R>(text: string, params: unknown[] = []) => {
      calls.push({ text, params });
      return { rows: rows as R[] };
    },
  };
  return { db, calls };
}

describe('parsePushBody', () => {
  it('accepts upserts and deletes', () => {
    const parsed = parsePushBody({ deviceId: DEVICE, changes: [change(), change({ rowKey: '["c2"]', row: null })] });
    expect(parsed).toEqual({
      ok: true,
      value: { deviceId: DEVICE, changes: [change(), change({ rowKey: '["c2"]', row: null })] },
    });
  });

  it.each([
    ['not an object', null],
    ['bad device', { deviceId: 'x', changes: [] }],
    ['changes missing', { deviceId: DEVICE }],
    ['table with SQL', { deviceId: DEVICE, changes: [change({ table: 'x; drop' })] }],
    ['empty key', { deviceId: DEVICE, changes: [change({ rowKey: '' })] }],
    ['float time', { deviceId: DEVICE, changes: [change({ changedAt: 1.5 })] }],
    ['array row', { deviceId: DEVICE, changes: [change({ row: [] })] }],
    ['row too large', { deviceId: DEVICE, changes: [change({ row: { v: 'x'.repeat(70_000) } })] }],
    ['too many', { deviceId: DEVICE, changes: Array.from({ length: MAX_PUSH_CHANGES + 1 }, () => change()) }],
  ])('rejects %s', (_label, body) => {
    expect(parsePushBody(body).ok).toBe(false);
  });
});

describe('parsePullQuery', () => {
  it('defaults and bounds', () => {
    expect(parsePullQuery(undefined, undefined)).toEqual({ ok: true, value: { since: 0, limit: 500 } });
    expect(parsePullQuery('12', '50')).toEqual({ ok: true, value: { since: 12, limit: 50 } });
    expect(parsePullQuery('-1', undefined).ok).toBe(false);
    expect(parsePullQuery('abc', undefined).ok).toBe(false);
    expect(parsePullQuery('0', '501').ok).toBe(false);
  });
});

describe('pushChanges', () => {
  it('sends one row per key, the latest change winning, scoped to the user', async () => {
    const { db, calls } = recorder([{ n: '2' }]);
    const result = await pushChanges(db, 'user-1', {
      deviceId: DEVICE,
      changes: [
        change({ changedAt: 2_000, row: { id: 'c1', name: 'New' } }),
        change({ changedAt: 1_000, row: { id: 'c1', name: 'Old' } }),
        change({ rowKey: '["c2"]', row: null }),
      ],
    });
    expect(result).toEqual({ applied: 2 });
    expect(calls[0]?.params).toEqual([
      'user-1',
      ['categories', 'categories'],
      ['["c1"]', '["c2"]'],
      [JSON.stringify({ id: 'c1', name: 'New' }), null],
      [2_000, 1_000],
      DEVICE,
    ]);
  });

  it('skips the query for an empty batch', async () => {
    const { db, calls } = recorder();
    expect(await pushChanges(db, 'user-1', { deviceId: DEVICE, changes: [] })).toEqual({ applied: 0 });
    expect(calls).toHaveLength(0);
  });
});

describe('pullChanges', () => {
  it("drops the device's own rows but advances the cursor past them", async () => {
    const { db } = recorder([
      { table_name: 'tasks', row_id: '["t1"]', data: { id: 't1' }, updated_at: '10', device_id: 'other-device', server_seq: '5' },
      { table_name: 'tasks', row_id: '["t2"]', data: null, updated_at: '11', device_id: DEVICE, server_seq: '6' },
    ]);
    expect(await pullChanges(db, 'user-1', DEVICE, 4, 2)).toEqual({
      changes: [{ table: 'tasks', rowKey: '["t1"]', row: { id: 't1' }, changedAt: 10, seq: 5 }],
      nextSince: 6,
      hasMore: true,
    });
  });

  it('keeps the cursor when nothing is new', async () => {
    const { db } = recorder([]);
    expect(await pullChanges(db, 'user-1', DEVICE, 9, 500)).toEqual({ changes: [], nextSince: 9, hasMore: false });
  });
});
