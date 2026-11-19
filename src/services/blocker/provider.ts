import type { DailyUsageReport } from '../../domain/screenTime';
import type {
  BlockerAuthorization,
  BlockerCapabilities,
  BlockerPermission,
  BlockerUnavailableReason,
  NativeBlockState,
  NativeRule,
} from '../../domain/blocker/types';

/** A launchable app listed by Android (iOS never exposes installed apps to the app). */
export interface InstalledApp {
  packageName: string;
  label: string;
  /** `data:image/png;base64,…` small icon, or null when it could not be rendered. */
  iconUri: string | null;
}

/** Result of the iOS system picker: only counts are visible to the app (opaque tokens). */
export interface PickedSelection {
  appCount: number;
  categoryCount: number;
  domainCount: number;
}

/** Texts the native side shows on its own (shield screen, overlay, native notifications). */
export interface NativeStrings {
  shieldTitle: string;
  shieldBody: string;
  shieldRemaining: string;
  shieldFooter: string;
  shieldReturn: string;
  /** Active theme colors (`#RRGGBB`), so the shield and overlay paint like the app. */
  shieldBg: string;
  shieldSurface: string;
  shieldBorder: string;
  shieldText: string;
  shieldMuted: string;
  shieldAccent: string;
  shieldAccentBright: string;
  shieldTrim: string;
  shieldDetail: string;
  limitWarningTitle: string;
  limitWarningBody: string;
  limitReachedTitle: string;
  limitReachedBody: string;
  serviceChannel: string;
  serviceTitle: string;
  serviceBody: string;
  /** "1" or "0": native daily-limit alerts follow the user's notification preference. */
  notifyLimits: string;
}

/**
 * Narrow boundary over the OS blocking capabilities (ARCHITECTURE.md §7.2). The service and its
 * tests only know this interface; `nativeProvider.ts` is the single file that talks to the
 * `TatakaeBlocking` native module.
 */
export interface BlockerProvider {
  getCapabilities(): Promise<BlockerCapabilities>;
  getAuthorization(): Promise<BlockerAuthorization>;
  /** iOS: Screen Time prompt (Face ID / passcode). Android: opens the matching system screen. */
  requestAuthorization(permission: BlockerPermission): Promise<BlockerAuthorization>;
  /** Android launchable apps (`<queries>` MAIN/LAUNCHER); empty on iOS. */
  listApps(): Promise<InstalledApp[]>;
  /** iOS system picker for `selectionId`; null when the user cancelled. */
  pickApps(selectionId: string): Promise<PickedSelection | null>;
  /** Drops the native copy of a selection (iOS tokens) once nothing uses it. */
  forgetSelection(selectionId: string): Promise<void>;
  /**
   * Replaces the whole set of rules this app owns (idempotent). Rules absent from `rules` are
   * released; the others are (re)armed. Resolves to what the OS enforces right after.
   */
  setRules(rules: readonly NativeRule[], strings: NativeStrings): Promise<NativeBlockState>;
  getState(): Promise<NativeBlockState>;
  /** Android: measured foreground time (ms) per package in `[from, to)`; empty map elsewhere. */
  getUsage(packages: readonly string[], from: number, to: number): Promise<Record<string, number>>;
  /**
   * Android: screen time per app for consecutive days split by `boundaries` ([start of day 0, …,
   * end of the last day]). Null where the device cannot measure it (iOS, web, older binary).
   */
  getDailyUsage(boundaries: readonly number[]): Promise<DailyUsageReport | null>;
}

const EMPTY_STATE: NativeBlockState = { enforcedRuleIds: [], armedRuleIds: [], errors: [], checkedAt: 0 };

/** Web, Expo Go, tests, or a build without the module: nothing is ever reported as blocked. */
export function createUnavailableProvider(
  platform: BlockerCapabilities['platform'],
  reason: BlockerUnavailableReason,
): BlockerProvider {
  const capabilities: BlockerCapabilities = {
    platform,
    available: false,
    unavailableReason: reason,
    canListApps: false,
    usesSystemPicker: false,
    supportsSchedules: false,
    supportsUsageLimits: false,
    canReadUsage: false,
  };
  const authorization: BlockerAuthorization = { missing: [], degraded: [] };
  return {
    getCapabilities: async () => capabilities,
    getAuthorization: async () => authorization,
    requestAuthorization: async () => authorization,
    listApps: async () => [],
    pickApps: async () => null,
    forgetSelection: async () => undefined,
    setRules: async (rules) => ({
      ...EMPTY_STATE,
      errors: rules.length ? [{ ruleId: null, message: `unavailable:${reason}` }] : [],
    }),
    getState: async () => EMPTY_STATE,
    getUsage: async () => ({}),
    getDailyUsage: async () => null,
  };
}
