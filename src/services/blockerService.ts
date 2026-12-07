import { type ActiveBreak, APP_STATE_KEYS } from '../config/appStateKeys';
import { PRODUCT } from '../config/product';
import { SETTINGS_KEYS } from '../config/settingsKeys';
import {
  closeBlockerSession,
  deleteBlockerLimit,
  deleteBlockerSchedule,
  deleteBlockerSelectionIfUnused,
  deleteFinishedBlockerHistory,
  getActiveBlockerSession,
  getActiveSession,
  getBlockerSchedule,
  getBlockerSelection,
  hasConfirmedApply,
  insertActiveBlockerSession,
  insertBlockingEvent,
  insertXpOnce,
  listBlockEntries,
  listBlockerLimits,
  listBlockerSchedules,
  listBlockerSelections,
  listBlockerSessions,
  listFocusByDay,
  listPauses,
  markBlockerSessionConfirmed,
  retireBlockerFamily,
  saveBlockerFamily,
  setBlockerFamilyIcon,
  setBlockerFamilyPomodoro,
  upsertBlockerLimit,
  upsertBlockerSchedule,
  upsertBlockerSelection,
} from '../db/repositories';
import { isUniqueConstraintError } from '../db/errors';
import { appStateRepo, settingsRepo } from '../db/repositories/keyValue';
import type { SqlDb } from '../db/SqlDb';
import {
  type DurationChoice,
  isOpenEnded,
  limitProgress,
  type LimitProgress,
  limitWindowStart,
  plannedEndAt,
  validateLimitMinutes,
} from '../domain/blocker/duration';
import { planBlockerNotifications } from '../domain/blocker/notifications';
import {
  DEFAULT_SELECTION_ID,
  desiredRules,
  type PomodoroBlockInput,
  isPomodoroRuleOf,
  pomodoroBlockEnd,
  pomodoroFamilyIds,
  ruleId,
  rulesBlockingAt,
  selectionIsEmpty,
  selectionSize,
} from '../domain/blocker/rules';
import {
  findScheduleConflict,
  nextOccurrenceStart,
  occurrenceAt,
  type ScheduleInputError,
  validateSchedule,
} from '../domain/blocker/schedule';
import { type BlockEntry, blockerStats, type BlockerStats } from '../domain/blocker/stats';
import { blockerStatus } from '../domain/blocker/status';
import type {
  BlockerAuthorization,
  BlockerCapabilities,
  BlockerConfig,
  BlockerLimit,
  BlockerPermission,
  BlockerSchedule,
  BlockerSelection,
  BlockerSession,
  BlockerStatus,
  NativeBlockState,
  NativeRule,
} from '../domain/blocker/types';
import { blockerSessionXp } from '../domain/blocker/xp';
import { deadline } from '../domain/timer/machine';
import { startOfLocalDay, toLocalDate } from '../domain/time/localDate';
import type { EpochMs, LocalDate } from '../domain/types';
import { en } from '../i18n/en';
import { PALETTES } from '../ui/theme/palettes';
import { readSavedTheme } from '../ui/theme/themePreference';
import {
  createUnavailableProvider,
  type BlockerProvider,
  type InstalledApp,
  type NativeStrings,
  type PickedSelection,
} from './blocker/provider';
import type { Clock } from './clock';
import { dataEvents } from './dataEvents';
import type { IdGenerator } from './ids';
import { type KeyedNotification, notifyBlockerSoon, syncBlockerNotifications } from './notificationService';

/**
 * App Blocker orchestration (ARCHITECTURE.md §7). SQLite holds the configuration and history; the
 * desired native rules are derived from it (`desiredRules`) and handed to the platform provider as
 * a full set after every change, at launch and when the app returns to the foreground. The native
 * side enforces and expires them on its own; the UI only ever shows what it reports back.
 */

let provider: BlockerProvider = createUnavailableProvider('web', 'moduleMissing');
let lastNative: NativeBlockState | null = null;

/** Installs the platform adapter (app start, tests). */
export function configureBlocker(next: BlockerProvider): void {
  provider = next;
  lastNative = null;
}

export function getBlockerProvider(): BlockerProvider {
  return provider;
}

// --- Configuration ----------------------------------------------------------------------------

export const DEFAULT_BLOCKER_CONFIG: BlockerConfig = {
  enabled: false,
  onboardingDone: false,
  defaultDurationMin: PRODUCT.blocker.defaultDurationMin,
  duringPomodoro: false,
  duringBreaks: false,
  schedulesEnabled: true,
  limitResetMinute: 0,
  notifications: { sessionStart: false, sessionEnd: true, limitWarnings: true, upcomingSchedule: true },
};

export async function getBlockerConfig(db: SqlDb): Promise<BlockerConfig> {
  const stored = await settingsRepo.get<Partial<BlockerConfig>>(db, SETTINGS_KEYS.blockerConfig);
  const selections = await listBlockerSelections(db);
  return {
    ...DEFAULT_BLOCKER_CONFIG,
    ...stored,
    // Each family carries its own switch; the stored global value is no longer read.
    duringPomodoro: selections.some((selection) => selection.isFamily && selection.duringPomodoro),
    notifications: { ...DEFAULT_BLOCKER_CONFIG.notifications, ...stored?.notifications },
  };
}

export type BlockerConfigPatch = Partial<Omit<BlockerConfig, 'notifications'>> & {
  notifications?: Partial<BlockerConfig['notifications']>;
};

export async function updateBlockerConfig(db: SqlDb, clock: Clock, patch: BlockerConfigPatch): Promise<BlockerConfig> {
  const current = await getBlockerConfig(db);
  const next: BlockerConfig = {
    ...current,
    ...patch,
    notifications: { ...current.notifications, ...patch.notifications },
  };
  await settingsRepo.set(db, SETTINGS_KEYS.blockerConfig, next, clock.now());
  // Turning the master switch off ends the manual session too (its restriction is released).
  if (current.enabled && !next.enabled) {
    const manual = await getActiveBlockerSession(db);
    if (manual) await closeManual(db, clock, manual, null);
  }
  dataEvents.emit('blocker', 'settings');
  await syncBlocker(db, clock);
  return next;
}

/** "Continue" on the intro enables it; leaving with Back only remembers the onboarding was seen. */
export async function finishOnboarding(db: SqlDb, clock: Clock, enable: boolean): Promise<void> {
  await updateBlockerConfig(db, clock, enable ? { onboardingDone: true, enabled: true } : { onboardingDone: true });
}

// --- Sync with the native side ----------------------------------------------------------------

export interface BlockerSyncResult {
  rules: NativeRule[];
  native: NativeBlockState | null;
}

async function pomodoroInput(db: SqlDb): Promise<PomodoroBlockInput | null> {
  const session = await getActiveSession(db);
  if (!session || (session.status !== 'running' && session.status !== 'paused')) return null;
  const pauses = await listPauses(db, session.id);
  const resumedAt = pauses.reduce((latest, pause) => Math.max(latest, pause.endedAt ?? 0), session.startedAt);
  return {
    sessionId: session.id,
    status: session.status,
    blockingRequested: session.blockingRequested,
    startAt: resumedAt,
    endAt: pomodoroBlockEnd({
      mode: session.mode ?? 'stopwatch',
      deadline: deadline(session, pauses),
      resumedAt,
    }),
  };
}

async function collectRules(db: SqlDb, now: EpochMs) {
  const config = await getBlockerConfig(db);
  const selections = new Map((await listBlockerSelections(db)).map((selection) => [selection.id, selection]));
  const manual = await getActiveBlockerSession(db);
  const pomodoro = await pomodoroInput(db);
  const breakState = pomodoro ? null : await appStateRepo.get<ActiveBreak>(db, APP_STATE_KEYS.activeBreak);
  const schedules = await listBlockerSchedules(db);
  const limits = await listBlockerLimits(db);
  const desired = desiredRules({
    config,
    selections,
    manual,
    pomodoro,
    activeBreak: breakState
      ? { startedAt: breakState.startedAt, endAt: breakState.startedAt + breakState.durationSec * 1000 }
      : null,
    schedules,
    limits,
    now,
  });
  return { config, selections, manual, pomodoro, schedules, limits, desired };
}

async function nativeStrings(config: BlockerConfig): Promise<NativeStrings> {
  const t = en.blocker;
  const palette = PALETTES[await readSavedTheme()];
  return {
    ...t.native,
    shieldBg: palette.bg,
    shieldSurface: palette.nightRaised,
    shieldBorder: palette.border,
    shieldText: palette.text,
    shieldMuted: palette.textMuted,
    shieldAccent: palette.primary,
    shieldAccentBright: palette.primaryBright,
    shieldTrim: palette.secondary,
    shieldDetail: palette.detail,
    limitWarningTitle: t.notifications.limitWarningTitle,
    limitWarningBody: t.notifications.limitWarningBody,
    limitReachedTitle: t.notifications.limitReachedTitle,
    limitReachedBody: t.notifications.limitReachedBody,
    notifyLimits: config.notifications.limitWarnings ? '1' : '0',
  };
}

// One sync at a time: rapid start → pause → resume stays ordered, and every call sends the latest state.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Sends the full desired rule set to the native module and records what it confirms. Best effort:
 * a native failure never breaks the timer or any screen, and is never shown as "blocked".
 */
export function syncBlocker(db: SqlDb, clock: Clock): Promise<BlockerSyncResult> {
  const run = queue.then(
    () => doSync(db, clock),
    () => doSync(db, clock),
  );
  queue = run.catch(() => undefined);
  return run;
}

async function doSync(db: SqlDb, clock: Clock): Promise<BlockerSyncResult> {
  const now = clock.now();
  const collected = await collectRules(db, now);
  let native: NativeBlockState | null = null;
  try {
    native = await provider.setRules(collected.desired.rules, await nativeStrings(collected.config));
  } catch (error) {
    console.warn('App Blocker sync failed', error);
  }
  lastNative = native;

  if (native) {
    const enforced = new Set(native.enforcedRuleIds);
    const manual = collected.manual;
    if (manual && !manual.nativeConfirmed && enforced.has(ruleId({ kind: 'manual', sessionId: manual.id }))) {
      await markBlockerSessionConfirmed(db, manual.id, now);
    }
    const pomodoro = collected.pomodoro;
    if (
      pomodoro &&
      [...enforced].some((id) => isPomodoroRuleOf(id, pomodoro.sessionId)) &&
      !(await hasConfirmedApply(db, pomodoro.sessionId))
    ) {
      await insertBlockingEvent(
        db,
        { id: `${pomodoro.sessionId}:apply`, sessionId: pomodoro.sessionId, action: 'apply', nativeConfirmed: true, detail: null },
        now,
      );
    }
  }

  await syncNotifications(db, clock, collected.config, collected.manual, collected.schedules);
  dataEvents.emit('blocker');
  return { rules: collected.desired.rules, native };
}

async function syncNotifications(
  db: SqlDb,
  clock: Clock,
  config: BlockerConfig,
  manual: BlockerSession | null,
  schedules: readonly BlockerSchedule[],
): Promise<void> {
  const slots = planBlockerNotifications({
    config,
    manual,
    schedules,
    now: clock.now(),
    leadMin: PRODUCT.blocker.upcomingLeadMin,
    maxUpcoming: PRODUCT.blocker.maxUpcomingNotifications,
  });
  const names = new Map(schedules.map((schedule) => [schedule.id, schedule.name]));
  const desired = slots.map((slot): KeyedNotification => {
    if (slot.type === 'sessionEnd') {
      return {
        key: slot.key,
        title: en.blocker.notifications.finishedTitle,
        body: en.blocker.notifications.finishedBody,
        at: { kind: 'once', atMs: slot.atMs },
      };
    }
    return {
      key: slot.key,
      title: en.blocker.notifications.upcomingTitle,
      body: en.blocker.notifications.upcomingBody(names.get(slot.scheduleId) ?? en.blocker.schedules.defaultName),
      at: { kind: 'weekly', expoWeekday: slot.expoWeekday, hour: slot.hour, minute: slot.minute },
    };
  });
  await syncBlockerNotifications(db, clock, desired);
}

/** Last native answer (refreshed on every sync), or a fresh read. */
export async function getNativeBlockState(): Promise<NativeBlockState | null> {
  try {
    lastNative = await provider.getState();
  } catch (error) {
    console.warn('App Blocker state read failed', error);
  }
  return lastNative;
}

// --- Overview (status shown everywhere) -------------------------------------------------------

export interface BlockerOverview {
  config: BlockerConfig;
  capabilities: BlockerCapabilities;
  authorization: BlockerAuthorization;
  selection: BlockerSelection | null;
  selectionCount: number;
  native: NativeBlockState | null;
  status: BlockerStatus;
  manual: BlockerSession | null;
  manualEnforced: boolean;
  pomodoro: { sessionId: string; paused: boolean; requested: boolean; enforced: boolean } | null;
  schedules: BlockerSchedule[];
  limits: BlockerLimit[];
  /** Schedules blocking right now according to their timing (the native state says if it is enforced). */
  activeScheduleIds: string[];
  nextScheduleStart: EpochMs | null;
  /** The main list first, then the families in creation order. */
  families: BlockerFamilyView[];
}

/** A family as App Blocker shows it: its apps, its own schedules and limit, and what it does now. */
export interface BlockerFamilyView {
  id: string;
  name: string;
  /** The first list: it cannot be deleted. */
  isMain: boolean;
  /** Also blocks during Pomodoro focus. */
  duringPomodoro: boolean;
  /** Icon chosen for the seal's card; null shows the default seal icon. */
  icon: string | null;
  selection: BlockerSelection | null;
  count: number;
  schedules: BlockerSchedule[];
  limit: BlockerLimit | null;
  /** The manual block running on this family, if any. */
  manual: BlockerSession | null;
  /** When the current restriction of this family ends (manual block or schedule), null when idle. */
  activeUntil: EpochMs | null;
  /** Next scheduled start, when schedules are on. */
  nextStart: EpochMs | null;
}

/** Display name: legacy rows were named after their id. */
export function familyName(selection: Pick<BlockerSelection, 'id' | 'name'> | null, id: string): string {
  if (id === DEFAULT_SELECTION_ID) return selection && selection.name !== id ? selection.name : en.blocker.families.mainName;
  return selection && selection.name !== id ? selection.name : en.blocker.schedules.defaultName;
}

function familyViews(
  collected: Awaited<ReturnType<typeof collectRules>>,
  activeScheduleIds: readonly string[],
  now: EpochMs,
): BlockerFamilyView[] {
  const { selections, schedules, limits, manual, config } = collected;
  const ids = [DEFAULT_SELECTION_ID, ...[...selections.values()].filter((s) => s.isFamily && s.id !== DEFAULT_SELECTION_ID).map((s) => s.id)];
  const active = new Set(activeScheduleIds);
  return ids.map((id) => {
    const selection = selections.get(id) ?? null;
    const own = schedules.filter((schedule) => schedule.selectionId === id);
    const ends: EpochMs[] = [];
    const manualHere = manual && manual.status === 'active' && manual.selectionId === id ? manual : null;
    if (manualHere) ends.push(manualHere.plannedEndAt);
    for (const schedule of own) {
      if (!active.has(schedule.id)) continue;
      const window = occurrenceAt(schedule, now);
      if (window) ends.push(window.end);
    }
    const starts = config.schedulesEnabled
      ? own
          .filter((schedule) => schedule.enabled)
          .map((schedule) => nextOccurrenceStart(schedule, now))
          .filter((value): value is number => value !== null)
      : [];
    return {
      id,
      name: familyName(selection, id),
      isMain: id === DEFAULT_SELECTION_ID,
      duringPomodoro: selection?.duringPomodoro ?? false,
      icon: selection?.icon ?? null,
      selection,
      count: selectionSize(selection),
      schedules: own,
      limit: limits.find((limit) => limit.selectionId === id) ?? null,
      manual: manualHere,
      activeUntil: ends.length ? Math.max(...ends) : null,
      nextStart: starts.length ? Math.min(...starts) : null,
    };
  });
}

export async function loadBlockerOverview(db: SqlDb, clock: Clock): Promise<BlockerOverview> {
  const now = clock.now();
  const collected = await collectRules(db, now);
  const capabilities = await provider.getCapabilities();
  const authorization = capabilities.available ? await provider.getAuthorization() : { missing: [], degraded: [] };
  const native = capabilities.available ? await getNativeBlockState() : null;
  const enforced = new Set(native?.enforcedRuleIds ?? []);
  const selection = collected.selections.get(DEFAULT_SELECTION_ID) ?? null;
  const { config, manual, pomodoro, schedules } = collected;

  const scheduleRules = collected.desired.rules.filter((rule) => rule.kind === 'weekly');
  const activeScheduleIds = rulesBlockingAt(scheduleRules, now).map((rule) => rule.id.slice('schedule:'.length));
  const starts = config.schedulesEnabled
    ? schedules
        .filter((schedule) => schedule.enabled)
        .map((schedule) => nextOccurrenceStart(schedule, now))
        .filter((value): value is number => value !== null)
    : [];

  const pomodoroView = pomodoro
    ? {
        sessionId: pomodoro.sessionId,
        paused: pomodoro.status === 'paused',
        requested: pomodoro.blockingRequested,
        enforced: [...enforced].some((id) => isPomodoroRuleOf(id, pomodoro.sessionId)),
      }
    : null;

  return {
    config,
    capabilities,
    authorization,
    selection,
    selectionCount: selectionSize(selection),
    native,
    status: blockerStatus({
      config,
      capabilities,
      authorization,
      hasSelection: !selectionIsEmpty(selection),
      native,
      pomodoroPaused: Boolean(pomodoroView && pomodoroView.paused && pomodoroView.requested && config.duringPomodoro),
      hasArmedSchedules: config.schedulesEnabled && schedules.some((schedule) => schedule.enabled),
    }),
    manual,
    manualEnforced: manual !== null && enforced.has(ruleId({ kind: 'manual', sessionId: manual.id })),
    pomodoro: pomodoroView,
    schedules,
    limits: collected.limits,
    activeScheduleIds,
    nextScheduleStart: starts.length ? Math.min(...starts) : null,
    families: familyViews(collected, activeScheduleIds, now),
  };
}

// --- Families ---------------------------------------------------------------------------------

export type FamilyNameError = 'nameEmpty' | 'nameTooLong' | 'maxReached';
export type SaveFamilyResult = { ok: true; id: string } | { ok: false; error: FamilyNameError };

function checkFamilyName(name: string): FamilyNameError | null {
  if (!name) return 'nameEmpty';
  if (name.length > PRODUCT.blocker.maxScheduleNameLength) return 'nameTooLong';
  return null;
}

/** A new, empty family. Its apps are chosen next, on its own screen. */
export async function createFamily(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  rawName: string,
  icon: string | null = null,
): Promise<SaveFamilyResult> {
  const name = rawName.trim();
  const invalid = checkFamilyName(name);
  if (invalid) return { ok: false, error: invalid };
  const count = (await listBlockerSelections(db)).filter((s) => s.isFamily && s.id !== DEFAULT_SELECTION_ID).length;
  if (count + 1 >= PRODUCT.blocker.maxFamilies) return { ok: false, error: 'maxReached' };
  const id = `fam-${newId()}`;
  await db.transaction(async (tx) => {
    await saveBlockerFamily(tx, { id, name }, clock.now());
    if (icon) await setBlockerFamilyIcon(tx, id, icon, clock.now());
  });
  dataEvents.emit('blocker');
  return { ok: true, id };
}

/** The icon on a seal's card; null goes back to the default seal icon. */
export async function setFamilyIcon(db: SqlDb, clock: Clock, id: string, icon: string | null): Promise<void> {
  await setBlockerFamilyIcon(db, id, icon, clock.now());
  dataEvents.emit('blocker');
}

export async function renameFamily(db: SqlDb, clock: Clock, id: string, rawName: string): Promise<SaveFamilyResult> {
  const name = rawName.trim();
  const invalid = checkFamilyName(name);
  if (invalid) return { ok: false, error: invalid };
  await saveBlockerFamily(db, { id, name }, clock.now());
  dataEvents.emit('blocker');
  return { ok: true, id };
}

/** The family's "Block during Pomodoro" switch. Applies to the running focus session at once. */
export async function setFamilyPomodoro(db: SqlDb, clock: Clock, id: string, on: boolean): Promise<void> {
  await setBlockerFamilyPomodoro(db, id, on, clock.now());
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
}

export type DeleteFamilyResult = { ok: true } | { ok: false; error: 'main' | 'active' };

/** Removes a family with its schedules and limit. Never the main list, never while it blocks by hand. */
export async function deleteFamily(db: SqlDb, clock: Clock, id: string): Promise<DeleteFamilyResult> {
  if (id === DEFAULT_SELECTION_ID) return { ok: false, error: 'main' };
  const manual = await getActiveBlockerSession(db);
  if (manual && manual.selectionId === id) return { ok: false, error: 'active' };
  await db.transaction(async (tx) => {
    for (const schedule of await listBlockerSchedules(tx)) {
      if (schedule.selectionId === id) await deleteBlockerSchedule(tx, schedule.id);
    }
    for (const limit of await listBlockerLimits(tx)) {
      if (limit.selectionId === id) await deleteBlockerLimit(tx, limit.id);
    }
    await retireBlockerFamily(tx, id, clock.now());
  });
  await dropSelectionIfUnused(db, id);
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
  return { ok: true };
}

// --- Permissions ------------------------------------------------------------------------------

export async function requestBlockerPermission(
  db: SqlDb,
  clock: Clock,
  permission: BlockerPermission,
): Promise<BlockerAuthorization> {
  let result: BlockerAuthorization = { missing: [], degraded: [] };
  try {
    result = await provider.requestAuthorization(permission);
  } catch (error) {
    console.warn('App Blocker permission request failed', error);
  }
  await syncBlocker(db, clock);
  return result;
}

// --- Selections -------------------------------------------------------------------------------

export async function listInstalledApps(): Promise<InstalledApp[]> {
  try {
    return await provider.listApps();
  } catch (error) {
    console.warn('Listing apps failed', error);
    return [];
  }
}

/** Android: the chosen package names (deduplicated). An empty list clears the selection. */
export async function saveAppSelection(
  db: SqlDb,
  clock: Clock,
  selectionId: string,
  packages: readonly string[],
): Promise<void> {
  const unique = [...new Set(packages)];
  await upsertBlockerSelection(
    db,
    { id: selectionId, name: selectionId, packages: unique, appCount: unique.length, categoryCount: 0, domainCount: 0 },
    clock.now(),
  );
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
}

/** iOS: system picker; the opaque selection stays native, only the counts are stored. */
export async function pickAppSelection(db: SqlDb, clock: Clock, selectionId: string): Promise<boolean> {
  const picked = await provider.pickApps(selectionId);
  if (!picked) return false;
  await saveSelectionCounts(db, clock, selectionId, picked);
  return true;
}

/**
 * iOS: the native selection changed (picker closed, or an item switched on/off in the list).
 * Stores the counts of the items switched on and re-applies every rule with them.
 */
export async function saveSelectionCounts(
  db: SqlDb,
  clock: Clock,
  selectionId: string,
  counts: PickedSelection,
): Promise<void> {
  await upsertBlockerSelection(
    db,
    {
      id: selectionId,
      name: selectionId,
      packages: [],
      appCount: counts.appCount,
      categoryCount: counts.categoryCount,
      domainCount: counts.domainCount,
    },
    clock.now(),
  );
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
}

export async function getSelection(db: SqlDb, selectionId: string): Promise<BlockerSelection | null> {
  return getBlockerSelection(db, selectionId);
}

async function dropSelectionIfUnused(db: SqlDb, selectionId: string): Promise<void> {
  if (selectionId === DEFAULT_SELECTION_ID) return;
  if (await deleteBlockerSelectionIfUnused(db, selectionId)) {
    await provider.forgetSelection(selectionId).catch(() => undefined);
  }
}

// --- Manual blocking sessions -----------------------------------------------------------------

export type StartBlockError =
  | 'unavailable'
  | 'disabled'
  | 'noSelection'
  | 'permission'
  | 'invalid'
  | 'tooShort'
  | 'tooLong'
  | 'alreadyActive'
  | 'activationFailed';

export type StartBlockResult =
  | { ok: true; sessionId: string }
  | { ok: false; error: StartBlockError; activeSessionId?: string; detail?: string };

/**
 * Starts a manual blocking session and only reports success when the native side confirms the
 * restriction. Otherwise the row is closed as `failed` and its rule released again.
 */
export async function startManualBlock(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  choice: DurationChoice,
  selectionId: string = DEFAULT_SELECTION_ID,
): Promise<StartBlockResult> {
  const capabilities = await provider.getCapabilities();
  if (!capabilities.available) return { ok: false, error: 'unavailable' };
  const config = await getBlockerConfig(db);
  if (!config.enabled) return { ok: false, error: 'disabled' };
  const selection = await getBlockerSelection(db, selectionId);
  if (selectionIsEmpty(selection)) return { ok: false, error: 'noSelection' };
  if ((await provider.getAuthorization()).missing.length > 0) return { ok: false, error: 'permission' };

  const now = clock.now();
  const plan = plannedEndAt(choice, now);
  if (!plan.ok) return { ok: false, error: plan.error };

  const id = newId();
  try {
    const existing = await db.transaction(async (tx) => {
      const active = await getActiveBlockerSession(tx);
      if (active) return active;
      await insertActiveBlockerSession(
        tx,
        { id, selectionId, startedAt: now, plannedEndAt: plan.endAt, appCount: selectionSize(selection) },
        now,
      );
      return null;
    });
    if (existing) return { ok: false, error: 'alreadyActive', activeSessionId: existing.id };
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
    const active = await getActiveBlockerSession(db);
    return { ok: false, error: 'alreadyActive', activeSessionId: active?.id };
  }
  dataEvents.emit('blocker');

  const { native } = await syncBlocker(db, clock);
  const rule = ruleId({ kind: 'manual', sessionId: id });
  if (native?.enforcedRuleIds.includes(rule)) {
    if (config.notifications.sessionStart) {
      await notifyBlockerSoon(clock, en.blocker.notifications.startedTitle, en.blocker.notifications.startedBody);
    }
    return { ok: true, sessionId: id };
  }
  const detail =
    native?.errors.map((error) => error.message).join('; ') || (native ? 'not enforced' : 'native module error');
  await db.transaction((tx) => closeBlockerSession(tx, id, { status: 'failed', endedAt: clock.now(), failureDetail: detail }, clock.now()));
  await syncBlocker(db, clock);
  return { ok: false, error: 'activationFailed', detail };
}

async function closeManual(
  db: SqlDb,
  clock: Clock,
  session: BlockerSession,
  newId: IdGenerator | null,
): Promise<'completed' | 'ended_early' | 'none'> {
  const now = clock.now();
  // Opening a seal locked "until opened" is its normal end, not an early stop.
  const completed = now >= session.plannedEndAt || isOpenEnded(session);
  const endedAt = Math.min(now, session.plannedEndAt);
  const outcome = await db.transaction(async (tx) => {
    const changed = await closeBlockerSession(
      tx,
      session.id,
      { status: completed ? 'completed' : 'ended_early', endedAt },
      now,
    );
    if (changed !== 1) return 'none' as const;
    if (completed && session.nativeConfirmed && newId) {
      const focus = await tx.all<{ started_at: number; ended_at: number }>(
        `SELECT started_at, ended_at FROM sessions
         WHERE status IN ('completed', 'stopped') AND started_at < ? AND ended_at > ?`,
        [endedAt, session.startedAt],
      );
      const xp = blockerSessionXp(
        { start: session.startedAt, end: endedAt },
        focus.map((row) => ({ start: row.started_at, end: row.ended_at })),
        PRODUCT.blocker.xpPerCompletedMinute,
      );
      if (xp > 0) {
        await insertXpOnce(
          tx,
          { id: newId(), sourceKey: `blocker:${session.id}`, sessionId: null, amount: xp, ruleVersion: PRODUCT.xp.ruleVersion },
          now,
        );
      }
    }
    return completed ? ('completed' as const) : ('ended_early' as const);
  });
  if (outcome !== 'none') dataEvents.emit('blocker', 'xp');
  return outcome;
}

/** "End Session" (after confirmation). Idempotent; other rules keep their restrictions. */
export async function endManualBlock(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  sessionId: string,
): Promise<'completed' | 'ended_early' | 'none'> {
  const session = await getActiveBlockerSession(db);
  if (!session || session.id !== sessionId) return 'none';
  const outcome = await closeManual(db, clock, session, newId);
  await syncBlocker(db, clock);
  return outcome;
}

/**
 * Launch, foreground, and when a manual session reaches its end while the app is open: closes an
 * expired manual session at its planned end (never later), clears finished "stop this occurrence"
 * markers, then resyncs. The native side has already lifted expired restrictions on its own.
 */
export async function reconcileBlocker(db: SqlDb, clock: Clock, newId: IdGenerator): Promise<void> {
  const now = clock.now();
  const manual = await getActiveBlockerSession(db);
  if (manual && now >= manual.plannedEndAt) await closeManual(db, clock, manual, newId);
  for (const schedule of await listBlockerSchedules(db)) {
    if (schedule.skipUntil !== null && schedule.skipUntil <= now) {
      await upsertBlockerSchedule(db, { ...schedule, skipUntil: null }, now);
    }
  }
  await syncBlocker(db, clock);
}

/** Pomodoro start: whether this focus session should request blocking (decided once, at start). */
export async function shouldBlockFocusSession(db: SqlDb): Promise<boolean> {
  try {
    const config = await getBlockerConfig(db);
    if (!config.enabled || !config.duringPomodoro) return false;
    const selections = new Map((await listBlockerSelections(db)).map((selection) => [selection.id, selection]));
    if (pomodoroFamilyIds(selections).every((id) => selectionIsEmpty(selections.get(id)))) return false;
    if (!(await provider.getCapabilities()).available) return false;
    return (await provider.getAuthorization()).missing.length === 0;
  } catch {
    return false;
  }
}

/** Pomodoro end: an audit row for the release of its restriction (other rules are untouched). */
export async function recordPomodoroRelease(db: SqlDb, clock: Clock, sessionId: string): Promise<void> {
  try {
    if (!(await hasConfirmedApply(db, sessionId))) return;
    await db.run(
      `INSERT OR IGNORE INTO blocking_events (id, session_id, action, native_confirmed, detail, created_at)
       VALUES (?, ?, 'release', 1, NULL, ?)`,
      [`${sessionId}:release`, sessionId, clock.now()],
    );
  } catch (error) {
    console.warn('App Blocker audit failed', error);
  }
}

// --- Schedules --------------------------------------------------------------------------------

export interface ScheduleInput {
  id: string | null;
  name: string;
  weekdaysMask: number;
  startMinute: number;
  endMinute: number;
  selectionId: string;
  enabled: boolean;
}

export type SaveScheduleResult =
  | { ok: true; id: string }
  | { ok: false; error: ScheduleInputError | 'noSelection' | 'maxReached' }
  /** Another schedule of the same seal already covers part of this period. */
  | { ok: false; error: 'overlap'; conflict: BlockerSchedule };

export async function saveSchedule(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  input: ScheduleInput,
): Promise<SaveScheduleResult> {
  const name = input.name.trim() || en.blocker.schedules.defaultName;
  const invalid = validateSchedule(
    { ...input, name },
    { maxNameLength: PRODUCT.blocker.maxScheduleNameLength, minLengthMin: PRODUCT.blocker.minScheduleMin },
  );
  if (invalid) return { ok: false, error: invalid };
  if (selectionIsEmpty(await getBlockerSelection(db, input.selectionId))) return { ok: false, error: 'noSelection' };
  const existing = input.id ? await getBlockerSchedule(db, input.id) : null;
  const all = await listBlockerSchedules(db);
  const conflict = findScheduleConflict(input, all, toLocalDate(clock.now()));
  if (conflict) return { ok: false, error: 'overlap', conflict };
  if (!existing && all.length >= PRODUCT.blocker.maxSchedules) {
    return { ok: false, error: 'maxReached' };
  }
  const id = existing?.id ?? newId();
  await upsertBlockerSchedule(
    db,
    {
      id,
      name,
      weekdaysMask: input.weekdaysMask,
      startMinute: input.startMinute,
      endMinute: input.endMinute,
      selectionId: input.selectionId,
      enabled: input.enabled,
      // Editing the timing starts fresh: a "stop this occurrence" marker only applied to the old one.
      skipUntil:
        existing && existing.startMinute === input.startMinute && existing.endMinute === input.endMinute
          ? existing.skipUntil
          : null,
    },
    clock.now(),
  );
  if (existing && existing.selectionId !== input.selectionId) await dropSelectionIfUnused(db, existing.selectionId);
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
  return { ok: true, id };
}

export async function setScheduleEnabled(db: SqlDb, clock: Clock, id: string, enabled: boolean): Promise<void> {
  const schedule = await getBlockerSchedule(db, id);
  if (!schedule || schedule.enabled === enabled) return;
  await upsertBlockerSchedule(db, { ...schedule, enabled, skipUntil: null }, clock.now());
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
}

/** A family's "On a schedule" switch: turns all of its schedules on or off at once. */
export async function setFamilySchedulesEnabled(db: SqlDb, clock: Clock, familyId: string, enabled: boolean): Promise<void> {
  const own = (await listBlockerSchedules(db)).filter((schedule) => schedule.selectionId === familyId && schedule.enabled !== enabled);
  for (const schedule of own) await upsertBlockerSchedule(db, { ...schedule, enabled, skipUntil: null }, clock.now());
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
}

export async function removeSchedule(db: SqlDb, clock: Clock, id: string): Promise<void> {
  const schedule = await getBlockerSchedule(db, id);
  if (!schedule) return;
  await deleteBlockerSchedule(db, id);
  await dropSelectionIfUnused(db, schedule.selectionId);
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
}

/** Stops only the occurrence in progress; the schedule stays enabled for the next ones. */
export async function skipCurrentOccurrence(db: SqlDb, clock: Clock, id: string): Promise<boolean> {
  const schedule = await getBlockerSchedule(db, id);
  if (!schedule) return false;
  const window = occurrenceAt(schedule, clock.now());
  if (!window) return false;
  await upsertBlockerSchedule(db, { ...schedule, skipUntil: window.end }, clock.now());
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
  return true;
}

/** A seal's open padlock while a schedule seals it: stops the current occurrence of each of its schedules. */
export async function skipFamilyOccurrences(db: SqlDb, clock: Clock, selectionId: string): Promise<void> {
  const now = clock.now();
  for (const schedule of await listBlockerSchedules(db)) {
    const skipped = schedule.skipUntil !== null && schedule.skipUntil > now;
    if (schedule.selectionId === selectionId && schedule.enabled && !skipped && occurrenceAt(schedule, now)) {
      await skipCurrentOccurrence(db, clock, schedule.id);
    }
  }
}

export async function getSchedule(db: SqlDb, id: string): Promise<BlockerSchedule | null> {
  return getBlockerSchedule(db, id);
}

// --- Daily limits -----------------------------------------------------------------------------

export type SaveLimitResult = { ok: true; id: string } | { ok: false; error: 'invalid' | 'noSelection' | 'maxReached' };

export async function saveLimit(
  db: SqlDb,
  clock: Clock,
  newId: IdGenerator,
  input: { id: string | null; selectionId: string; limitMin: number; enabled: boolean },
): Promise<SaveLimitResult> {
  if (!validateLimitMinutes(input.limitMin)) return { ok: false, error: 'invalid' };
  if (selectionIsEmpty(await getBlockerSelection(db, input.selectionId))) return { ok: false, error: 'noSelection' };
  const limits = await listBlockerLimits(db);
  const existing = limits.find((limit) => limit.id === input.id || limit.selectionId === input.selectionId) ?? null;
  if (!existing && limits.length >= PRODUCT.blocker.maxLimits) return { ok: false, error: 'maxReached' };
  const id = existing?.id ?? newId();
  await upsertBlockerLimit(db, { id, selectionId: input.selectionId, limitMin: input.limitMin, enabled: input.enabled }, clock.now());
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
  return { ok: true, id };
}

export async function removeLimit(db: SqlDb, clock: Clock, id: string): Promise<void> {
  const limit = (await listBlockerLimits(db)).find((entry) => entry.id === id);
  if (!limit) return;
  await deleteBlockerLimit(db, id);
  await dropSelectionIfUnused(db, limit.selectionId);
  dataEvents.emit('blocker');
  await syncBlocker(db, clock);
}

export interface LimitUsage {
  limit: BlockerLimit;
  selection: BlockerSelection | null;
  /** Null when the platform does not hand usage to the app, or access is missing (never estimated). */
  progress: LimitProgress | null;
  enforced: boolean;
}

export async function loadLimitUsage(db: SqlDb, clock: Clock): Promise<LimitUsage[]> {
  const now = clock.now();
  const config = await getBlockerConfig(db);
  const capabilities = await provider.getCapabilities();
  const authorization = capabilities.available ? await provider.getAuthorization() : null;
  const canRead = capabilities.canReadUsage && authorization !== null && !authorization.missing.includes('usageAccess');
  const native = capabilities.available ? await getNativeBlockState() : null;
  const from = limitWindowStart(now, config.limitResetMinute);
  const result: LimitUsage[] = [];
  for (const limit of await listBlockerLimits(db)) {
    const selection = await getBlockerSelection(db, limit.selectionId);
    let progress: LimitProgress | null = null;
    if (canRead && selection && selection.packages.length > 0) {
      try {
        const usage = await provider.getUsage(selection.packages, from, now);
        const used = Object.values(usage).reduce((sum, ms) => sum + ms, 0);
        progress = limitProgress(used, limit.limitMin, PRODUCT.blocker.limitWarnPercent);
      } catch (error) {
        console.warn('Usage read failed', error);
      }
    }
    result.push({
      limit,
      selection,
      progress,
      enforced: native?.enforcedRuleIds.includes(ruleId({ kind: 'limit', limitId: limit.id })) ?? false,
    });
  }
  return result;
}

// --- Statistics and history -------------------------------------------------------------------

export interface BlockerStatsView {
  stats: BlockerStats;
  /** Declared focus (all finished sessions) today — a different metric, shown separately. */
  focusTodaySec: number;
}

/** All-time records. Per-period charts live in the Blocker tab of Statistics. */
export async function loadBlockerStats(db: SqlDb, clock: Clock): Promise<BlockerStatsView> {
  const now = clock.now();
  const today = toLocalDate(now);
  const entries = await listBlockEntries(db, 0, now);
  const focus = await listFocusByDay(db, today, today);
  return {
    stats: blockerStats(entries, today),
    focusTodaySec: focus.reduce((sum, day) => sum + day.focusedSec, 0),
  };
}

/** Confirmed blocks still running on or after `from`, and whether blocking can run on this device at all. */
export interface BlockEntriesView {
  entries: BlockEntry[];
  available: boolean;
}

export async function loadBlockEntriesSince(db: SqlDb, clock: Clock, from: LocalDate): Promise<BlockEntriesView> {
  const entries = await listBlockEntries(db, startOfLocalDay(from), clock.now());
  const capabilities = await provider.getCapabilities();
  return { entries, available: capabilities.available };
}

export type HistoryItem =
  | { kind: 'manual'; session: BlockerSession }
  | { kind: 'pomodoro'; entry: BlockEntry };

export async function loadBlockerHistory(db: SqlDb, clock: Clock, limit: number): Promise<HistoryItem[]> {
  const manual = (await listBlockerSessions(db, limit)).map((session): HistoryItem => ({ kind: 'manual', session }));
  const pomodoro = (await listBlockEntries(db, 0, clock.now()))
    .filter((entry) => entry.source === 'pomodoro')
    .map((entry): HistoryItem => ({ kind: 'pomodoro', entry }));
  const startOf = (item: HistoryItem) => (item.kind === 'manual' ? item.session.startedAt : item.entry.startedAt);
  return [...manual, ...pomodoro].sort((a, b) => startOf(b) - startOf(a)).slice(0, limit);
}

/** Deletes finished history only; selections, schedules, limits and the active session stay. */
export async function resetBlockerStats(db: SqlDb): Promise<number> {
  const removed = await db.transaction((tx) => deleteFinishedBlockerHistory(tx));
  dataEvents.emit('blocker');
  return removed;
}
