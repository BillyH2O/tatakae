/** @jest-environment node */
import { appStateRepo, totalXp } from '../../db/repositories';
import { EMPTY_JOURNAL_DRAFT } from '../../domain/journal';
import { asLocalDate as d, localInstant } from '../../domain/time/localDate';
import type { JournalDraft } from '../../domain/types';
import { createMigratedDb } from '../../test/factories';
import { createFakeClock, createSequentialIds } from '../../test/fakeClock';
import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { saveJournalDay } from '../journalService';
import { awardCompletedQuests, loadQuestBoard, refreshEventQuests } from '../questBoardService';
import { createManualSession, finishSession, startSession } from '../sessionService';

const MIN = 60_000;
const DAY = 86_400_000;
// Thursday of the week Monday 2026-10-19 → Sunday 2026-10-25.
const NOW = localInstant(d('2026-10-22'), 15, 0);

async function setup() {
  const db = await createMigratedDb(NOW);
  return { db, clock: createFakeClock(NOW), newId: createSequentialIds('q') };
}
type Env = Awaited<ReturnType<typeof setup>>;

async function timerSession(env: Env, minutes: number) {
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

const weekly = async (env: Env, id: string) => (await loadQuestBoard(env.db, env.clock)).weekly.find((q) => q.id === id)!;

const COMPLETE: JournalDraft = {
  ...EMPTY_JOURNAL_DRAFT,
  mood: 'good',
  energy: 50,
  mainTheme: 'gratitude',
  ideas: 'a',
  wentWell: 'b',
  wentBadly: 'c',
  toImprove: 'd',
};

describe('weekly quests', () => {
  it('a timer session completes the quest; the system pays it once, by itself', async () => {
    const env = await setup();
    expect(await awardCompletedQuests(env.db, env.clock, env.newId)).toEqual([]);
    expect((await weekly(env, 'focus_session')).progress.status).toBe('in_progress');

    await timerSession(env, 25);
    const quest = await weekly(env, 'focus_session');
    expect(quest.progress).toEqual({ value: 1, target: 1, status: 'ready' });
    const before = await totalXp(env.db);

    expect(await awardCompletedQuests(env.db, env.clock, env.newId)).toEqual([{ key: quest.key, xp: 20 }]);
    expect(await totalXp(env.db)).toBe(before + 20);
    expect((await weekly(env, 'focus_session')).progress.status).toBe('claimed');
    expect(await awardCompletedQuests(env.db, env.clock, env.newId)).toEqual([]);
    expect(await totalXp(env.db)).toBe(before + 20);
  });

  it('a manual entry neither counts nor earns XP', async () => {
    const env = await setup();
    const manual = await createManualSession(env.db, env.clock, env.newId, {
      date: d('2026-10-21'),
      time: '10:00',
      durationMin: 60,
      categoryId: null,
      taskId: null,
      habitOccurrenceId: null,
      allowOverlap: false,
    });
    expect(manual.ok).toBe(true);
    expect((await weekly(env, 'focus_session')).progress.status).toBe('in_progress');
    expect(await awardCompletedQuests(env.db, env.clock, env.newId)).toEqual([]);
    expect(await totalXp(env.db)).toBe(0);
  });

  it('a habit checked on its day and a 3-day streak ready their quests', async () => {
    const env = await setup();
    await env.db.run(
      `INSERT INTO habits (id, title, weekdays_mask, start_local_date, created_at, updated_at)
       VALUES ('h1', 'Run', 127, '2026-10-01', 1, 1)`,
    );
    for (const day of ['2026-10-20', '2026-10-21', '2026-10-22']) {
      const doneAt = localInstant(d(day), 8, 0);
      await env.db.run(
        `INSERT INTO habit_occurrences (id, habit_id, local_date, status, completed_at, created_at, updated_at)
         VALUES (?, 'h1', ?, 'done', ?, 1, 1)`,
        [`o-${day}`, day, doneAt],
      );
    }
    expect((await weekly(env, 'habit')).progress).toMatchObject({ value: 1, status: 'ready' });
    expect((await weekly(env, 'streak')).progress).toMatchObject({ value: 3, status: 'ready' });
    const paid = await awardCompletedQuests(env.db, env.clock, env.newId);
    expect(paid.map((q) => q.xp).sort()).toEqual([15, 30]);
    expect(await totalXp(env.db)).toBe(45);
  });
});

describe('journal of the day', () => {
  it('pays once for today completed today, never for a back-filled day', async () => {
    const env = await setup();
    await saveJournalDay(env.db, env.clock, d('2026-10-21'), COMPLETE, env.newId);
    expect(await totalXp(env.db)).toBe(0);

    await saveJournalDay(env.db, env.clock, d('2026-10-22'), { ...COMPLETE, toImprove: '' }, env.newId);
    expect(await totalXp(env.db)).toBe(0);
    await saveJournalDay(env.db, env.clock, d('2026-10-22'), COMPLETE, env.newId);
    await saveJournalDay(env.db, env.clock, d('2026-10-22'), { ...COMPLETE, ideas: 'edited' }, env.newId);
    expect(await totalXp(env.db)).toBe(10);
    expect((await weekly(env, 'journal')).progress.status).toBe('ready');
  });
});

describe('event quests', () => {
  const live = (quests: Record<string, unknown>[]) => async () => ({ quests });
  const quest = (over: Record<string, unknown> = {}) => ({
    id: 'ev1',
    title: 'Halloween sprint',
    description: 'Two focus sessions before Sunday.',
    metric: 'focus_sessions',
    target: 2,
    xp: 60,
    startsAt: NOW - DAY,
    endsAt: NOW + 2 * DAY,
    ...over,
  });

  it('caches the server list, measures it locally and pays on claim', async () => {
    const env = await setup();
    expect(await refreshEventQuests(env.db, env.clock, { fetchLive: live([quest(), quest({ id: 'old', endsAt: NOW - 1 })]) })).toBe(
      'updated',
    );
    // Within the refresh interval nothing is fetched again.
    expect(await refreshEventQuests(env.db, env.clock, { fetchLive: live([]) })).toBe('fresh');

    let board = await loadQuestBoard(env.db, env.clock);
    expect(board.events.map((q) => q.id)).toEqual(['ev1']);
    expect(board.events[0]).toMatchObject({ title: 'Halloween sprint', progress: { value: 0, status: 'in_progress' } });

    await timerSession(env, 10);
    await timerSession(env, 10);
    board = await loadQuestBoard(env.db, env.clock);
    expect(board.events[0]?.progress.status).toBe('ready');
    expect(await awardCompletedQuests(env.db, env.clock, env.newId)).toContainEqual({ key: 'event:ev1', xp: 60 });
  });

  it('keeps the last copy offline and drops a quest once it ends', async () => {
    const env = await setup();
    await refreshEventQuests(env.db, env.clock, { fetchLive: live([quest()]) });
    env.clock.advance(60 * MIN);
    const offline = async () => {
      throw new Error('no network');
    };
    expect(await refreshEventQuests(env.db, env.clock, { fetchLive: offline })).toBe('offline');
    expect((await loadQuestBoard(env.db, env.clock)).events).toHaveLength(1);
    expect(await appStateRepo.get(env.db, APP_STATE_KEYS.eventQuests)).not.toBeNull();

    env.clock.set(NOW + 3 * DAY);
    expect((await loadQuestBoard(env.db, env.clock)).events).toHaveLength(0);
    // Completed after its end: an ended quest pays nothing.
    await timerSession(env, 10);
    await timerSession(env, 10);
    const paid = await awardCompletedQuests(env.db, env.clock, env.newId);
    expect(paid.map((q) => q.key)).not.toContain('event:ev1');
  });
});
