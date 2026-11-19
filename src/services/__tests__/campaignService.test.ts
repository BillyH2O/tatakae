/** @jest-environment node */
import { listHabits, totalXp } from '../../db/repositories';
import type { Campaign } from '../../domain/campaigns';
import { asLocalDate as d, localInstant } from '../../domain/time/localDate';
import { createMigratedDb } from '../../test/factories';
import { createFakeClock, createSequentialIds } from '../../test/fakeClock';
import {
  awardCampaigns,
  joinCampaign,
  keepCampaignQuestAsHabit,
  leaveCampaign,
  loadCampaignBoard,
  loadCampaignView,
  refreshCampaigns,
  toggleCampaignQuest,
} from '../campaignService';
import { finishSession, startSession } from '../sessionService';

const MIN = 60_000;
const DAY = 86_400_000;
const NOW = localInstant(d('2026-12-02'), 9, 0);

const ARC: Campaign = {
  id: 'winter-arc-0001',
  title: 'Winter Arc',
  description: 'Forge a routine.',
  image: 'lib:07',
  color: '#4C9BFF',
  startDay: d('2026-12-01'),
  days: 3,
  dayXp: 15,
  finishXp: 300,
  quests: [
    { id: 'wake', title: 'Up at 6', icon: 'alarm', kind: 'check' },
    { id: 'focus', title: '25 min of focus', icon: 'timer-outline', kind: 'metric', metric: 'focus_minutes', target: 25 },
  ],
};

async function setup(campaigns: Campaign[] = [ARC]) {
  const db = await createMigratedDb(NOW);
  const env = { db, clock: createFakeClock(NOW), newId: createSequentialIds('c') };
  await refreshCampaigns(env.db, env.clock, { force: true, fetchLive: async () => ({ campaigns }) });
  return env;
}
type Env = Awaited<ReturnType<typeof setup>>;

async function focus(env: Env, minutes: number) {
  const started = await startSession(env.db, env.clock, env.newId, {
    mode: 'countdown',
    plannedSec: minutes * 60,
    categoryId: null,
    taskId: null,
    habitOccurrenceId: null,
  });
  if (!started.ok) throw new Error('refused');
  env.clock.advance(minutes * MIN);
  await finishSession(env.db, env.clock, env.newId, started.sessionId);
}

describe('campaigns', () => {
  it('lists a live campaign as open until the player joins it', async () => {
    const env = await setup();
    let board = await loadCampaignBoard(env.db, env.clock);
    expect(board.open.map((v) => v.campaign.id)).toEqual([ARC.id]);
    expect(board.joined).toEqual([]);
    expect(board.todayPending).toBe(false);

    expect(await joinCampaign(env.db, env.clock, ARC.id)).toBe(true);
    board = await loadCampaignBoard(env.db, env.clock);
    expect(board.open).toEqual([]);
    expect(board.joined[0]).toMatchObject({ joinedOn: '2026-12-02', dayNumber: 2, phase: 'running' });
    expect(board.joined[0]?.today).toMatchObject({ done: 0, total: 2 });
    expect(board.todayPending).toBe(true);
  });

  it('ticks today only, measures focus, pays the day once', async () => {
    const env = await setup();
    await joinCampaign(env.db, env.clock, ARC.id);
    expect(await toggleCampaignQuest(env.db, env.clock, ARC.id, 'wake')).toBe(true);
    // A metric quest is measured, never ticked.
    expect(await toggleCampaignQuest(env.db, env.clock, ARC.id, 'focus')).toBeNull();
    expect(await awardCampaigns(env.db, env.clock, env.newId)).toEqual([]);

    await focus(env, 25);
    const view = await loadCampaignView(env.db, env.clock, ARC.id);
    expect(view?.today?.complete).toBe(true);
    const before = await totalXp(env.db);
    expect(await awardCampaigns(env.db, env.clock, env.newId)).toEqual([{ key: `campaign:${ARC.id}:2026-12-02`, xp: 15 }]);
    expect(await awardCampaigns(env.db, env.clock, env.newId)).toEqual([]);
    expect(await totalXp(env.db)).toBe(before + 15);
    expect((await loadCampaignBoard(env.db, env.clock)).todayPending).toBe(false);
  });

  it('keeps past days read-only and gives the finish bonus at the rate', async () => {
    const env = await setup();
    await joinCampaign(env.db, env.clock, ARC.id);
    for (let day = 0; day < 2; day += 1) {
      await toggleCampaignQuest(env.db, env.clock, ARC.id, 'wake');
      await focus(env, 25);
      await awardCampaigns(env.db, env.clock, env.newId);
      env.clock.advance(DAY - 25 * MIN);
    }
    // Day 4: the campaign is over.
    expect(await toggleCampaignQuest(env.db, env.clock, ARC.id, 'wake')).toBeNull();
    const paid = await awardCampaigns(env.db, env.clock, env.newId);
    expect(paid).toEqual([{ key: `campaign:${ARC.id}:finish`, xp: 300 }]);

    const board = await loadCampaignBoard(env.db, env.clock);
    const recap = board.finished[0];
    expect(recap?.summary).toMatchObject({ settled: 2, complete: 2, rate: 1, success: true });
    expect(recap?.xpEarned).toBe(15 + 15 + 300);
  });

  it('keeps the recap after the admin deletes the campaign', async () => {
    const env = await setup();
    await joinCampaign(env.db, env.clock, ARC.id);
    await refreshCampaigns(env.db, env.clock, { force: true, fetchLive: async () => ({ campaigns: [] }) });
    expect((await loadCampaignBoard(env.db, env.clock)).joined[0]?.campaign.title).toBe('Winter Arc');
  });

  it('refreshes the stored copy of a joined campaign', async () => {
    const env = await setup();
    await joinCampaign(env.db, env.clock, ARC.id);
    await refreshCampaigns(env.db, env.clock, {
      force: true,
      fetchLive: async () => ({ campaigns: [{ ...ARC, title: 'Winter Arc II' }] }),
    });
    await refreshCampaigns(env.db, env.clock, { force: true, fetchLive: async () => ({ campaigns: [] }) });
    expect((await loadCampaignView(env.db, env.clock, ARC.id))?.campaign.title).toBe('Winter Arc II');
  });

  it('offline, keeps the last copy', async () => {
    const env = await setup();
    const outcome = await refreshCampaigns(env.db, env.clock, {
      force: true,
      fetchLive: async () => {
        throw new Error('offline');
      },
    });
    expect(outcome).toBe('offline');
    expect((await loadCampaignBoard(env.db, env.clock)).open).toHaveLength(1);
  });

  it('leaving deletes the ticks; joining again starts over from today', async () => {
    const env = await setup();
    await joinCampaign(env.db, env.clock, ARC.id);
    await toggleCampaignQuest(env.db, env.clock, ARC.id, 'wake');
    await leaveCampaign(env.db, env.clock, ARC.id);
    expect((await loadCampaignBoard(env.db, env.clock)).open).toHaveLength(1);
    await joinCampaign(env.db, env.clock, ARC.id);
    expect((await loadCampaignView(env.db, env.clock, ARC.id))?.today?.done).toBe(0);
  });

  it('turns a quest into a habit once, without touching habits before', async () => {
    const env = await setup();
    await joinCampaign(env.db, env.clock, ARC.id);
    expect(await listHabits(env.db)).toEqual([]);
    expect(await keepCampaignQuestAsHabit(env.db, env.clock, env.newId, ARC.id, 'wake')).toBe(true);
    expect(await keepCampaignQuestAsHabit(env.db, env.clock, env.newId, ARC.id, 'wake')).toBe(false);
    const habits = await listHabits(env.db);
    expect(habits.map((h) => [h.title, h.weekdaysMask])).toEqual([['Up at 6', 127]]);
    expect((await loadCampaignView(env.db, env.clock, ARC.id))?.keptQuestIds).toEqual(['wake']);
  });

  it('cannot join an ended campaign', async () => {
    const env = await setup([{ ...ARC, startDay: d('2026-11-01') }]);
    expect(await joinCampaign(env.db, env.clock, ARC.id)).toBe(false);
    expect((await loadCampaignBoard(env.db, env.clock)).open).toEqual([]);
  });
});
