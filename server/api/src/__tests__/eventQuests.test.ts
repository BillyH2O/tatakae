/** @jest-environment node */
import {
  deleteQuest,
  insertQuest,
  isAdmin,
  listLiveQuests,
  parseEventQuestInput,
  parseQuestId,
  updateQuest,
  verifiedEmailOf,
} from '../eventQuests';
import type { Queryable } from '../sync';

const DAY = 86_400_000;
const START = Date.UTC(2026, 10, 6, 18);

const body = (over: Record<string, unknown> = {}) => ({
  title: '  Weekend sprint ',
  description: 'Three focus sessions.',
  metric: 'focus_sessions',
  target: 3,
  xp: 40,
  startsAt: START,
  endsAt: START + 2 * DAY,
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

describe('parseEventQuestInput', () => {
  it('accepts a sound quest and trims its texts', () => {
    expect(parseEventQuestInput(body())).toEqual({
      ok: true,
      value: { ...body(), title: 'Weekend sprint' },
    });
    expect(parseEventQuestInput(body({ description: undefined }))).toMatchObject({ ok: true, value: { description: '' } });
  });

  it.each([
    [{ title: '   ' }, 'title invalid'],
    [{ title: 'x'.repeat(61) }, 'title invalid'],
    [{ description: 'x'.repeat(201) }, 'description invalid'],
    [{ metric: 'steps' }, 'metric invalid'],
    [{ target: 0 }, 'target invalid'],
    [{ target: 1.5 }, 'target invalid'],
    [{ xp: 501 }, 'xp invalid'],
    [{ endsAt: START }, 'window invalid'],
    [{ startsAt: '2026-11-06' }, 'window invalid'],
    [{ endsAt: START + 32 * DAY }, 'window too long'],
  ])('refuses %j', (over, error) => {
    expect(parseEventQuestInput(body(over))).toEqual({ ok: false, error });
  });

  it('refuses a non-object body', () => {
    expect(parseEventQuestInput(null)).toEqual({ ok: false, error: 'body must be an object' });
  });
});

describe('parseQuestId', () => {
  it('accepts a uuid and refuses anything else', () => {
    expect(parseQuestId('3f1c2a9e-0b7d-4e55-9a3c-1f2e3d4c5b6a')).toMatchObject({ ok: true });
    expect(parseQuestId('../etc')).toEqual({ ok: false, error: 'invalid id' });
  });
});

describe('isAdmin', () => {
  const user = (id: string, verifiedEmail: string | null = null) => ({ id, verifiedEmail });

  it('matches the listed user ids only', () => {
    expect(isAdmin(user('u1'), { ADMIN_USER_IDS: ' u0 , u1 ' })).toBe(true);
    expect(isAdmin(user('u2'), { ADMIN_USER_IDS: 'u0,u1' })).toBe(false);
    expect(isAdmin(user('u1'), {})).toBe(false);
    expect(isAdmin(user(''), { ADMIN_USER_IDS: ',' })).toBe(false);
  });

  it('matches a verified email, case-insensitively', () => {
    const env = { ADMIN_EMAILS: ' Boss@Example.com , other@example.com' };
    expect(isAdmin(user('u9', 'boss@example.COM'), env)).toBe(true);
    expect(isAdmin(user('u9', 'someone@example.com'), env)).toBe(false);
    expect(isAdmin(user('u9', null), env)).toBe(false);
  });
});

describe('verifiedEmailOf', () => {
  it('keeps the email only when the token says it is verified', () => {
    expect(verifiedEmailOf({ email: 'a@b.c', emailVerified: true })).toBe('a@b.c');
    expect(verifiedEmailOf({ email: 'a@b.c', email_verified: true })).toBe('a@b.c');
    expect(verifiedEmailOf({ email: 'a@b.c', emailVerified: false })).toBeNull();
    expect(verifiedEmailOf({ email: 'a@b.c' })).toBeNull();
    expect(verifiedEmailOf({ emailVerified: true })).toBeNull();
  });
});

describe('queries', () => {
  const row = {
    id: 'q1',
    title: 'Weekend sprint',
    description: '',
    metric: 'focus_sessions',
    target: 3,
    xp: 40,
    starts_at: String(START),
    ends_at: String(START + DAY),
  };

  it('lists the quests that have not ended, with epoch numbers', async () => {
    const { db, calls } = recorder([row]);
    expect(await listLiveQuests(db, START)).toEqual([
      { id: 'q1', title: 'Weekend sprint', description: '', metric: 'focus_sessions', target: 3, xp: 40, startsAt: START, endsAt: START + DAY },
    ]);
    expect(calls[0]?.text).toContain('ends_at > $1');
    expect(calls[0]?.params).toEqual([START]);
  });

  it('records the admin on insert and reports a missing quest on update and delete', async () => {
    const insert = recorder([row]);
    await insertQuest(insert.db, 'q1', { ...body(), title: 'Weekend sprint' } as never, 'admin-1');
    expect(insert.calls[0]?.params.at(-1)).toBe('admin-1');

    const none = recorder([]);
    expect(await updateQuest(none.db, 'q1', body() as never)).toBeNull();
    expect(await deleteQuest(none.db, 'q1')).toBe(false);
  });
});
