/** @jest-environment node */
import { getActiveBlockerSession, getBlockerSession } from '../../db/repositories';
import type { SqlDb } from '../../db/SqlDb';
import { appStateRepo } from '../../db/repositories/keyValue';
import { APP_STATE_KEYS } from '../../config/appStateKeys';
import { maskFromWeekdays } from '../../domain/habits';
import { createFakeBlockerProvider, type FakeBlockerProvider } from '../../test/fakeBlockerProvider';
import { createFakeClock, createSequentialIds } from '../../test/fakeClock';
import { createMigratedDb } from '../../test/factories';
import {
  configureBlocker,
  createFamily,
  deleteFamily,
  endManualBlock,
  getBlockerConfig,
  getSelection,
  loadBlockerHistory,
  loadBlockerOverview,
  loadBlockerStats,
  loadLimitUsage,
  pickAppSelection,
  reconcileBlocker,
  removeSchedule,
  renameFamily,
  resetBlockerStats,
  saveAppSelection,
  saveLimit,
  saveSchedule,
  setScheduleEnabled,
  skipCurrentOccurrence,
  startManualBlock,
  setFamilyIcon,
  setFamilyPomodoro,
  updateBlockerConfig,
} from '../blockerService';
import { createUnavailableProvider } from '../blocker/provider';
import { finishSession, pauseSession, resumeSession, startBreak, startSession } from '../sessionService';

const MIN = 60_000;

const allXp = (db: SqlDb) =>
  db.all<{ source_key: string; amount: number }>('SELECT source_key, amount FROM xp_transactions ORDER BY created_at');
const START = new Date(2026, 9, 22, 10, 0, 0).getTime(); // Thursday 10:00

async function setup(options: { platform?: 'ios' | 'android'; configured?: boolean } = {}) {
  const db = await createMigratedDb(START);
  const clock = createFakeClock(START);
  const newId = createSequentialIds('b');
  const native: FakeBlockerProvider = createFakeBlockerProvider(clock, { platform: options.platform });
  configureBlocker(native);
  if (options.configured !== false) {
    await updateBlockerConfig(db, clock, { enabled: true, onboardingDone: true });
    await saveAppSelection(db, clock, 'default', ['com.video', 'com.social']);
  }
  return { db, clock, newId, native };
}

afterEach(() => configureBlocker(createUnavailableProvider('web', 'platform')));

describe('app selection', () => {
  it('saves, restores and deselects apps (deduplicated)', async () => {
    const { db, clock } = await setup({ configured: false });
    await saveAppSelection(db, clock, 'default', ['com.a', 'com.b', 'com.a']);
    expect((await getSelection(db, 'default'))?.packages).toEqual(['com.a', 'com.b']);
    await saveAppSelection(db, clock, 'default', ['com.b']);
    expect((await getSelection(db, 'default'))?.appCount).toBe(1);
    await saveAppSelection(db, clock, 'default', []);
    const overview = await loadBlockerOverview(db, clock);
    expect(overview.selectionCount).toBe(0);
    expect(overview.status).toBe('notConfigured');
  });

  it('iOS: stores only the counts returned by the system picker; cancelling changes nothing', async () => {
    const { db, clock, native } = await setup({ platform: 'ios', configured: false });
    native.nextPick = { appCount: 3, categoryCount: 1, domainCount: 0 };
    expect(await pickAppSelection(db, clock, 'default')).toBe(true);
    expect(await getSelection(db, 'default')).toMatchObject({ packages: [], appCount: 3, categoryCount: 1 });
    native.nextPick = null;
    expect(await pickAppSelection(db, clock, 'default')).toBe(false);
    expect((await getSelection(db, 'default'))?.appCount).toBe(3);
  });
});

describe('families', () => {
  it('lists the main list first, creates, renames and keeps names when apps change', async () => {
    const { db, clock, newId } = await setup();
    const created = await createFamily(db, clock, newId, '  Night scroll ');
    expect(created.ok).toBe(true);
    const id = created.ok ? created.id : '';
    await saveAppSelection(db, clock, id, ['com.video']);
    let families = (await loadBlockerOverview(db, clock)).families;
    expect(families.map((family) => [family.name, family.isMain, family.count])).toEqual([
      ['Distractions', true, 2],
      ['Night scroll', false, 1],
    ]);
    expect(await renameFamily(db, clock, id, '')).toEqual({ ok: false, error: 'nameEmpty' });
    await renameFamily(db, clock, id, 'Evenings');
    families = (await loadBlockerOverview(db, clock)).families;
    expect(families[1]?.name).toBe('Evenings');
  });

  it('keeps the icon chosen for a seal, and lets the main list have one too', async () => {
    const { db, clock, newId } = await setup();
    const created = await createFamily(db, clock, newId, 'Social', 'instagram');
    const id = created.ok ? created.id : '';
    let families = (await loadBlockerOverview(db, clock)).families;
    expect(families.map((family) => family.icon)).toEqual([null, 'instagram']);
    await setFamilyIcon(db, clock, 'default', 'gamepad-variant');
    await setFamilyIcon(db, clock, id, null);
    families = (await loadBlockerOverview(db, clock)).families;
    expect(families.map((family) => [family.name, family.icon])).toEqual([
      ['Distractions', 'gamepad-variant'],
      ['Social', null],
    ]);
  });

  it('the padlock seals until opened: opening it is a completed block, not an early stop', async () => {
    const { db, clock, newId, native } = await setup();
    const result = await startManualBlock(db, clock, newId, { kind: 'untilOpened' });
    if (!result.ok) throw new Error('start failed');
    expect(native.rules[0]).toMatchObject({ kind: 'window', selectionId: 'default' });
    clock.set(START + 90 * MIN);
    expect(await endManualBlock(db, clock, newId, result.sessionId)).toBe('completed');
    expect((await loadBlockerOverview(db, clock)).manual).toBeNull();
  });

  it('blocks one family by hand and reports until when', async () => {
    const { db, clock, newId, native } = await setup();
    const created = await createFamily(db, clock, newId, 'Games');
    const id = created.ok ? created.id : '';
    await saveAppSelection(db, clock, id, ['com.game']);
    const result = await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 30 }, id);
    expect(result.ok).toBe(true);
    expect(native.rules[0]).toMatchObject({ kind: 'window', selectionId: id, packages: ['com.game'] });
    const [main, games] = (await loadBlockerOverview(db, clock)).families;
    expect(main?.activeUntil).toBeNull();
    expect(games?.activeUntil).toBe(START + 30 * MIN);
    expect(await deleteFamily(db, clock, id)).toEqual({ ok: false, error: 'active' });
  });

  it('deletes a family with its schedules and limit, never the main list', async () => {
    const { db, clock, newId } = await setup();
    const created = await createFamily(db, clock, newId, 'Work');
    const id = created.ok ? created.id : '';
    await saveAppSelection(db, clock, id, ['com.chat']);
    await saveSchedule(db, clock, newId, {
      id: null,
      name: 'Mornings',
      weekdaysMask: maskFromWeekdays([1, 2, 3, 4, 5]),
      startMinute: 9 * 60,
      endMinute: 12 * 60,
      selectionId: id,
      enabled: true,
    });
    await saveLimit(db, clock, newId, { id: null, selectionId: id, limitMin: 30, enabled: true });
    expect((await loadBlockerOverview(db, clock)).families[1]?.schedules).toHaveLength(1);
    expect(await deleteFamily(db, clock, 'default')).toEqual({ ok: false, error: 'main' });
    expect(await deleteFamily(db, clock, id)).toEqual({ ok: true });
    const overview = await loadBlockerOverview(db, clock);
    expect(overview.families).toHaveLength(1);
    expect(overview.schedules).toHaveLength(0);
    expect(overview.limits).toHaveLength(0);
  });
});

describe('settings', () => {
  it('persists configuration over defaults', async () => {
    const { db, clock } = await setup({ configured: false });
    expect(await getBlockerConfig(db)).toMatchObject({ enabled: false, onboardingDone: false, duringPomodoro: false });
    await updateBlockerConfig(db, clock, { notifications: { sessionStart: true } });
    await setFamilyPomodoro(db, clock, 'default', true);
    const config = await getBlockerConfig(db);
    // Derived from the families: on as soon as one seal blocks during Pomodoro.
    expect(config.duringPomodoro).toBe(true);
    expect(config.notifications).toMatchObject({ sessionStart: true, sessionEnd: true });
  });
});

describe('manual blocking sessions', () => {
  it('starts only when the native side confirms, and reports the session as enforced', async () => {
    const { db, clock, newId, native } = await setup();
    const result = await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 30 });
    expect(result.ok).toBe(true);
    const session = await getActiveBlockerSession(db);
    expect(session).toMatchObject({ status: 'active', plannedEndAt: START + 30 * MIN, nativeConfirmed: true, appCount: 2 });
    expect(native.rules.map((rule) => rule.id)).toEqual([`manual:${session?.id}`]);
    const overview = await loadBlockerOverview(db, clock);
    expect(overview.status).toBe('active');
    expect(overview.manualEnforced).toBe(true);
  });

  it('never reports a false success: a refused restriction is recorded as failed and released', async () => {
    const { db, clock, newId, native } = await setup();
    native.refuseEnforcement = true;
    const result = await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 30 });
    expect(result).toMatchObject({ ok: false, error: 'activationFailed' });
    expect(await getActiveBlockerSession(db)).toBeNull();
    expect(native.rules).toEqual([]);
    const history = await loadBlockerHistory(db, clock, 10);
    expect(history[0]).toMatchObject({ kind: 'manual', session: { status: 'failed' } });
  });

  it('refuses without apps, without permission, when disabled, or when unavailable', async () => {
    const empty = await setup({ configured: false });
    await updateBlockerConfig(empty.db, empty.clock, { enabled: true, onboardingDone: true });
    expect(await startManualBlock(empty.db, empty.clock, empty.newId, { kind: 'preset', minutes: 30 })).toMatchObject({
      error: 'noSelection',
    });

    const denied = await setup();
    denied.native.missing = ['usageAccess'];
    expect(await startManualBlock(denied.db, denied.clock, denied.newId, { kind: 'preset', minutes: 30 })).toMatchObject({
      error: 'permission',
    });
    expect((await loadBlockerOverview(denied.db, denied.clock)).status).toBe('permissionRequired');

    const off = await setup();
    await updateBlockerConfig(off.db, off.clock, { enabled: false });
    expect(await startManualBlock(off.db, off.clock, off.newId, { kind: 'preset', minutes: 30 })).toMatchObject({
      error: 'disabled',
    });

    const web = await setup();
    configureBlocker(createUnavailableProvider('web', 'platform'));
    expect(await startManualBlock(web.db, web.clock, web.newId, { kind: 'preset', minutes: 30 })).toMatchObject({
      error: 'unavailable',
    });
    expect((await loadBlockerOverview(web.db, web.clock)).status).toBe('unavailable');
  });

  it('rejects a second identical session, even started concurrently', async () => {
    const { db, clock, newId } = await setup();
    const [a, b] = await Promise.all([
      startManualBlock(db, clock, newId, { kind: 'preset', minutes: 30 }),
      startManualBlock(db, clock, newId, { kind: 'preset', minutes: 30 }),
    ]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    expect([a, b].find((result) => !result.ok)).toMatchObject({ error: 'alreadyActive' });
  });

  it('ends early (tracked as ended early, no XP) and is idempotent', async () => {
    const { db, clock, newId, native } = await setup();
    const result = await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 60 });
    if (!result.ok) throw new Error('start failed');
    clock.advance(20 * MIN);
    expect(await endManualBlock(db, clock, newId, result.sessionId)).toBe('ended_early');
    expect(await endManualBlock(db, clock, newId, result.sessionId)).toBe('none');
    expect(await getBlockerSession(db, result.sessionId)).toMatchObject({ status: 'ended_early', endedAt: START + 20 * MIN });
    expect(native.rules).toEqual([]);
    expect(await allXp(db)).toEqual([]);
  });

  it('expires at its planned end even if the app was closed for longer, with XP once', async () => {
    const { db, clock, newId } = await setup();
    const result = await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 60 });
    if (!result.ok) throw new Error('start failed');
    clock.advance(5 * 60 * MIN); // app reopened 5 h later
    await Promise.all([reconcileBlocker(db, clock, newId), reconcileBlocker(db, clock, newId)]);
    expect(await getBlockerSession(db, result.sessionId)).toMatchObject({ status: 'completed', endedAt: START + 60 * MIN });
    expect(await allXp(db)).toEqual([{ source_key: `blocker:${result.sessionId}`, amount: 30 }]);
  });

  it('restores the active session after a restart (state comes from SQLite + native)', async () => {
    const { db, clock, newId } = await setup();
    const result = await startManualBlock(db, clock, newId, { kind: 'endOfDay' });
    if (!result.ok) throw new Error('start failed');
    // "Restart": a fresh provider instance, same database.
    const restarted = createFakeBlockerProvider(clock);
    configureBlocker(restarted);
    await reconcileBlocker(db, clock, newId);
    const overview = await loadBlockerOverview(db, clock);
    expect(overview.manual?.id).toBe(result.sessionId);
    expect(overview.manualEnforced).toBe(true);
  });

  it('turning the App Blocker off ends the manual session and releases every rule', async () => {
    const { db, clock, newId, native } = await setup();
    await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 30 });
    await updateBlockerConfig(db, clock, { enabled: false });
    expect(await getActiveBlockerSession(db)).toBeNull();
    expect(native.rules).toEqual([]);
  });

  it('a revoked permission is reflected immediately: never shown as active', async () => {
    const { db, clock, newId, native } = await setup();
    await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 30 });
    native.missing = ['overlay'];
    const overview = await loadBlockerOverview(db, clock);
    expect(overview.status).toBe('permissionRequired');
    expect(overview.manualEnforced).toBe(false);
  });
});

describe('schedules', () => {
  const workInput = {
    id: null,
    name: 'Work',
    weekdaysMask: maskFromWeekdays([1, 2, 3, 4, 5]),
    startMinute: 9 * 60,
    endMinute: 12 * 60,
    selectionId: 'default',
    enabled: true,
  };

  it('validates and arms a schedule natively; the native side reports it enforced during its window', async () => {
    const { db, clock, newId, native } = await setup();
    expect(await saveSchedule(db, clock, newId, { ...workInput, weekdaysMask: 0 })).toEqual({ ok: false, error: 'noDays' });
    expect(await saveSchedule(db, clock, newId, { ...workInput, selectionId: 'nothing' })).toEqual({
      ok: false,
      error: 'noSelection',
    });
    const saved = await saveSchedule(db, clock, newId, workInput);
    if (!saved.ok) throw new Error('save failed');
    expect(native.rules[0]).toMatchObject({ id: `schedule:${saved.id}`, kind: 'weekly', weekdays: [1, 2, 3, 4, 5] });
    const overview = await loadBlockerOverview(db, clock);
    expect(overview.status).toBe('active');
    expect(overview.activeScheduleIds).toEqual([saved.id]);
  });

  it('refuses a second schedule of the same seal over the same period; editing itself is fine', async () => {
    const { db, clock, newId } = await setup();
    const saved = await saveSchedule(db, clock, newId, workInput);
    if (!saved.ok) throw new Error('save failed');
    const clash = await saveSchedule(db, clock, newId, { ...workInput, name: 'Twice', startMinute: 11 * 60, endMinute: 13 * 60 });
    expect(clash).toMatchObject({ ok: false, error: 'overlap', conflict: { id: saved.id } });
    expect(await saveSchedule(db, clock, newId, { ...workInput, startMinute: 12 * 60, endMinute: 13 * 60 })).toMatchObject({ ok: true });
    expect(await saveSchedule(db, clock, newId, { ...workInput, id: saved.id, endMinute: 11 * 60 + 30 })).toEqual({
      ok: true,
      id: saved.id,
    });
  });

  it('a manual session during a scheduled block: ending it keeps the schedule enforced', async () => {
    const { db, clock, newId, native } = await setup();
    const saved = await saveSchedule(db, clock, newId, workInput);
    if (!saved.ok) throw new Error('save failed');
    const manual = await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 15 });
    if (!manual.ok) throw new Error('start failed');
    await endManualBlock(db, clock, newId, manual.sessionId);
    const state = await native.getState();
    expect(state.enforcedRuleIds).toEqual([`schedule:${saved.id}`]);
  });

  it('stops only the current occurrence; disabling stops all; deleting releases only its rule', async () => {
    const { db, clock, newId, native } = await setup();
    const saved = await saveSchedule(db, clock, newId, workInput);
    // Overlapping periods are allowed across seals only.
    const games = await createFamily(db, clock, newId, 'Games');
    const gamesId = games.ok ? games.id : '';
    await saveAppSelection(db, clock, gamesId, ['com.game']);
    const other = await saveSchedule(db, clock, newId, {
      ...workInput,
      name: 'Other',
      startMinute: 600,
      endMinute: 660,
      selectionId: gamesId,
    });
    if (!saved.ok || !other.ok) throw new Error('save failed');

    expect(await skipCurrentOccurrence(db, clock, saved.id)).toBe(true);
    let state = await native.getState();
    expect(state.enforcedRuleIds).toEqual([`schedule:${other.id}`]); // overlap: the other one still blocks
    clock.set(new Date(2026, 9, 23, 9, 30).getTime()); // next day: the skipped schedule runs again
    await reconcileBlocker(db, clock, newId);
    state = await native.getState();
    expect(state.enforcedRuleIds).toContain(`schedule:${saved.id}`);

    await setScheduleEnabled(db, clock, saved.id, false);
    expect(native.rules.map((rule) => rule.id)).toEqual([`schedule:${other.id}`]);
    await removeSchedule(db, clock, other.id);
    expect(native.rules).toEqual([]);
  });
});

describe('Pomodoro integration', () => {
  const countdown = { mode: 'countdown' as const, plannedSec: 25 * 60, categoryId: null, taskId: null, habitOccurrenceId: null };

  it('blocks the focus interval, releases on pause and end, keeps a schedule active', async () => {
    const { db, clock, newId, native } = await setup();
    await setFamilyPomodoro(db, clock, 'default', true);
    const schedule = await saveSchedule(db, clock, newId, {
      id: null,
      name: 'Morning',
      weekdaysMask: 127,
      startMinute: 9 * 60,
      endMinute: 11 * 60,
      selectionId: 'default',
      enabled: true,
    });
    if (!schedule.ok) throw new Error('save failed');

    const started = await startSession(db, clock, newId, countdown);
    if (!started.ok) throw new Error('start failed');
    const pomodoroRule = `pomodoro:${started.sessionId}`;
    expect((await native.getState()).enforcedRuleIds).toEqual([pomodoroRule, `schedule:${schedule.id}`]);
    expect((await loadBlockerOverview(db, clock)).pomodoro).toMatchObject({ requested: true, enforced: true });

    clock.advance(5 * MIN);
    await pauseSession(db, clock, newId, started.sessionId);
    expect(native.rules.map((rule) => rule.id)).toEqual([`schedule:${schedule.id}`]);
    expect((await loadBlockerOverview(db, clock)).pomodoro).toMatchObject({ paused: true });

    clock.advance(5 * MIN);
    await resumeSession(db, clock, started.sessionId);
    const resumed = native.rules.find((rule) => rule.id === pomodoroRule);
    // The restriction follows the shifted deadline: start + 25 min focus + 5 min pause.
    expect(resumed).toMatchObject({ kind: 'window', endAt: START + 30 * MIN });

    await finishSession(db, clock, newId, started.sessionId, { reason: 'interrupted' });
    expect(native.rules.map((rule) => rule.id)).toEqual([`schedule:${schedule.id}`]);
    const stats = await loadBlockerStats(db, clock);
    expect(stats.stats.endedEarlyCount).toBe(1); // stopped Pomodoro with confirmed blocking
  });

  it('does not request blocking when the option is off or permissions are missing', async () => {
    const off = await setup();
    const a = await startSession(off.db, off.clock, off.newId, countdown);
    if (!a.ok) throw new Error('start failed');
    expect(off.native.rules).toEqual([]);

    const denied = await setup();
    await setFamilyPomodoro(denied.db, denied.clock, 'default', true);
    denied.native.missing = ['screenTime'];
    const b = await startSession(denied.db, denied.clock, denied.newId, countdown);
    if (!b.ok) throw new Error('start failed');
    expect(denied.native.rules).toEqual([]);
  });

  it('blocks every seal switched on for Pomodoro, and only those', async () => {
    const { db, clock, newId, native } = await setup();
    const games = await createFamily(db, clock, newId, 'Games');
    if (!games.ok) throw new Error('create failed');
    await saveAppSelection(db, clock, games.id, ['com.game']);
    await setFamilyPomodoro(db, clock, games.id, true);
    const started = await startSession(db, clock, newId, countdown);
    if (!started.ok) throw new Error('start failed');
    expect(native.rules.map((rule) => rule.id)).toEqual([`pomodoro:${started.sessionId}@${games.id}`]);
    expect((await loadBlockerOverview(db, clock)).pomodoro).toMatchObject({ requested: true, enforced: true });

    await setFamilyPomodoro(db, clock, 'default', true);
    expect(native.rules.map((rule) => rule.id).sort()).toEqual(
      [`pomodoro:${started.sessionId}`, `pomodoro:${started.sessionId}@${games.id}`].sort(),
    );
    await setFamilyPomodoro(db, clock, games.id, false);
    expect(native.rules.map((rule) => rule.id)).toEqual([`pomodoro:${started.sessionId}`]);
  });

  it('blocks breaks only when configured', async () => {
    const { db, clock, newId, native } = await setup();
    await setFamilyPomodoro(db, clock, 'default', true);
    await updateBlockerConfig(db, clock, { duringBreaks: true });
    await startBreak(db, clock, 5 * 60);
    expect(native.rules.map((rule) => rule.id)).toEqual([`break:${START}`]);
    await appStateRepo.remove(db, APP_STATE_KEYS.activeBreak);
    await reconcileBlocker(db, clock, newId);
    expect(native.rules).toEqual([]);
  });
});

describe('daily limits', () => {
  it('validates the allowance and reports measured usage only', async () => {
    const { db, clock, newId, native } = await setup();
    await saveAppSelection(db, clock, 'lim-1', ['com.video']);
    expect(await saveLimit(db, clock, newId, { id: null, selectionId: 'lim-1', limitMin: 1, enabled: true })).toEqual({
      ok: false,
      error: 'invalid',
    });
    const saved = await saveLimit(db, clock, newId, { id: null, selectionId: 'lim-1', limitMin: 30, enabled: true });
    if (!saved.ok) throw new Error('save failed');
    native.usage = { 'com.video': 25 * MIN };
    let usage = await loadLimitUsage(db, clock);
    expect(usage[0]?.progress).toMatchObject({ state: 'warning', remainingSec: 5 * 60 });
    expect(usage[0]?.enforced).toBe(false);

    native.reachedLimits.add(`limit:${saved.id}`);
    usage = await loadLimitUsage(db, clock);
    expect(usage[0]?.enforced).toBe(true);

    native.missing = ['usageAccess'];
    usage = await loadLimitUsage(db, clock);
    expect(usage[0]?.progress).toBeNull(); // never estimated
  });

  it('iOS never shows usage numbers (not provided by the system)', async () => {
    const { db, clock, newId, native } = await setup({ platform: 'ios' });
    native.nextPick = { appCount: 1, categoryCount: 0, domainCount: 0 };
    await pickAppSelection(db, clock, 'lim-ios');
    await saveLimit(db, clock, newId, { id: null, selectionId: 'lim-ios', limitMin: 60, enabled: true });
    expect((await loadLimitUsage(db, clock))[0]?.progress).toBeNull();
  });
});

describe('statistics and reset', () => {
  it('aggregates confirmed blocks, and reset keeps selection, schedules and the active session', async () => {
    const { db, clock, newId } = await setup();
    const first = await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 30 });
    if (!first.ok) throw new Error('start failed');
    clock.advance(30 * MIN);
    await reconcileBlocker(db, clock, newId);
    const second = await startManualBlock(db, clock, newId, { kind: 'preset', minutes: 60 });
    if (!second.ok) throw new Error('start failed');
    clock.advance(10 * MIN);
    await saveSchedule(db, clock, newId, {
      id: null,
      name: 'Evening',
      weekdaysMask: 127,
      startMinute: 20 * 60,
      endMinute: 23 * 60,
      selectionId: 'default',
      enabled: true,
    });

    const view = await loadBlockerStats(db, clock);
    expect(view.stats.completedCount).toBe(1);
    expect(view.stats.todaySec).toBe(40 * 60); // 30 completed + 10 of the active one

    expect(await resetBlockerStats(db)).toBe(1);
    expect(await getActiveBlockerSession(db)).not.toBeNull();
    expect((await getSelection(db, 'default'))?.packages).toHaveLength(2);
    expect((await loadBlockerOverview(db, clock)).schedules).toHaveLength(1);
    expect((await loadBlockerStats(db, clock)).stats.completedCount).toBe(0);
  });
});
