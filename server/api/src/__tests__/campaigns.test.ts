/** @jest-environment node */
import {
  deleteCampaign,
  insertCampaign,
  isDayString,
  listLiveCampaigns,
  liveCutoffDay,
  parseCampaignInput,
  updateCampaign,
} from '../campaigns';
import type { Queryable } from '../sync';

const body = (over: Record<string, unknown> = {}) => ({
  title: '  Winter Arc ',
  description: '66 days to forge a new routine.',
  image: 'lib:07',
  color: '#4c9bff',
  startDay: '2026-12-01',
  days: 66,
  dayXp: 15,
  finishXp: 300,
  quests: [
    { id: 'wake', title: 'Up at 6', icon: 'weather-sunset-up', kind: 'check' },
    { id: 'focus', title: '25 min of focus', icon: 'timer-outline', kind: 'metric', metric: 'focus_minutes', target: 25 },
  ],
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

describe('parseCampaignInput', () => {
  it('accepts a sound campaign, trims texts and upper-cases the color', () => {
    const parsed = parseCampaignInput(body());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.title).toBe('Winter Arc');
    expect(parsed.value.color).toBe('#4C9BFF');
    expect(parsed.value.quests).toHaveLength(2);
    expect(parsed.value.quests[0]).toEqual({ id: 'wake', title: 'Up at 6', icon: 'weather-sunset-up', kind: 'check' });
  });

  it('accepts an https image and no image', () => {
    expect(parseCampaignInput(body({ image: 'https://cdn.example.com/winter.jpg' })).ok).toBe(true);
    expect(parseCampaignInput(body({ image: '' })).ok).toBe(true);
    expect(parseCampaignInput(body({ image: undefined })).ok).toBe(true);
  });

  it.each([
    ['empty title', { title: '  ' }],
    ['plain http image', { image: 'http://example.com/a.jpg' }],
    ['javascript image', { image: 'javascript:alert(1)' }],
    ['bad color', { color: 'blue' }],
    ['impossible day', { startDay: '2026-02-30' }],
    ['zero days', { days: 0 }],
    ['too many days', { days: 121 }],
    ['negative day xp', { dayXp: -1 }],
    ['no quests', { quests: [] }],
    ['nine quests', { quests: Array.from({ length: 9 }, (_, i) => ({ id: `q${i}`, title: 'Q', icon: 'star', kind: 'check' })) }],
    ['repeated quest id', { quests: [{ id: 'a', title: 'A', icon: 'star', kind: 'check' }, { id: 'a', title: 'B', icon: 'star', kind: 'check' }] }],
    ['unknown metric', { quests: [{ id: 'a', title: 'A', icon: 'star', kind: 'metric', metric: 'steps', target: 3 }] }],
    ['metric without target', { quests: [{ id: 'a', title: 'A', icon: 'star', kind: 'metric', metric: 'focus_minutes' }] }],
    ['unknown kind', { quests: [{ id: 'a', title: 'A', icon: 'star', kind: 'typed' }] }],
  ])('refuses %s', (_label, over) => {
    expect(parseCampaignInput(body(over)).ok).toBe(false);
  });
});

describe('days', () => {
  it('knows real calendar days', () => {
    expect(isDayString('2028-02-29')).toBe(true);
    expect(isDayString('2026-02-29')).toBe(false);
    expect(isDayString('2026-1-01')).toBe(false);
  });

  it('keeps a day of slack before now', () => {
    expect(liveCutoffDay(Date.UTC(2026, 11, 1, 10))).toBe('2026-11-30');
  });
});

describe('campaign queries', () => {
  const row = {
    id: 'c1',
    title: 'Winter Arc',
    description: '',
    image: 'lib:07',
    color: '#4C9BFF',
    start_day: '2026-12-01',
    days: 66,
    day_xp: 15,
    finish_xp: 300,
    quests: [{ id: 'wake', title: 'Up at 6', icon: 'star', kind: 'check' }],
  };

  it('lists campaigns not ended yet with the cutoff day', async () => {
    const { db, calls } = recorder([row]);
    const list = await listLiveCampaigns(db, Date.UTC(2026, 11, 2));
    expect(calls[0]?.params).toEqual(['2026-12-01']);
    expect(list[0]).toMatchObject({ id: 'c1', startDay: '2026-12-01', dayXp: 15, finishXp: 300 });
  });

  it('stores quests as JSON and the admin id', async () => {
    const { db, calls } = recorder([row]);
    const parsed = parseCampaignInput(body());
    if (!parsed.ok) throw new Error(parsed.error);
    await insertCampaign(db, 'c1', parsed.value, 'admin-1');
    expect(calls[0]?.params[9]).toBe(JSON.stringify(parsed.value.quests));
    expect(calls[0]?.params[10]).toBe('admin-1');
  });

  it('reports a missing campaign on update and delete', async () => {
    const { db } = recorder([]);
    const parsed = parseCampaignInput(body());
    if (!parsed.ok) throw new Error(parsed.error);
    expect(await updateCampaign(db, 'nope', parsed.value)).toBeNull();
    expect(await deleteCampaign(db, 'nope')).toBe(false);
  });
});
