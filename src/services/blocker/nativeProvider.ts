import { Platform } from 'react-native';

import { TatakaeBlocking, type TatakaeBlockingNativeModule } from '../../../modules/tatakae-blocking';
import { type DailyUsageReport, parseScreenTimeCategory } from '../../domain/screenTime';
import type {
  BlockerAuthorization,
  BlockerCapabilities,
  BlockerPermission,
  NativeBlockState,
} from '../../domain/blocker/types';
import { type BlockerProvider, createUnavailableProvider, type InstalledApp, type PickedSelection } from './provider';

const PERMISSIONS: readonly BlockerPermission[] = ['screenTime', 'usageAccess', 'overlay', 'exactAlarm', 'notifications'];

function parse(json: string | null): unknown {
  if (json === null) return null;
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []);
const permissions = (value: unknown): BlockerPermission[] =>
  strings(value).filter((v): v is BlockerPermission => (PERMISSIONS as readonly string[]).includes(v));
const count = (value: unknown): number => (typeof value === 'number' && value >= 0 ? Math.floor(value) : 0);

/** Parses what the native side reports. Anything malformed reads as "nothing enforced". */
export function parseNativeState(json: string | null): NativeBlockState {
  const o = record(parse(json));
  const errors = Array.isArray(o.errors)
    ? o.errors.map((entry) => {
        const e = record(entry);
        return {
          ruleId: typeof e.ruleId === 'string' && e.ruleId ? e.ruleId : null,
          message: typeof e.message === 'string' ? e.message : 'unknown',
        };
      })
    : [];
  return {
    enforcedRuleIds: strings(o.enforcedRuleIds),
    armedRuleIds: strings(o.armedRuleIds),
    errors,
    checkedAt: typeof o.checkedAt === 'number' ? o.checkedAt : 0,
  };
}

export function parseAuthorization(json: string | null): BlockerAuthorization {
  const o = record(parse(json));
  return { missing: permissions(o.missing), degraded: permissions(o.degraded) };
}

function parseCapabilities(json: string | null): BlockerCapabilities {
  const o = record(parse(json));
  const platform = o.platform === 'ios' || o.platform === 'android' ? o.platform : 'web';
  const reason = o.unavailableReason;
  return {
    platform,
    available: o.available === true,
    unavailableReason:
      reason === 'platform' || reason === 'moduleMissing' || reason === 'osTooOld' || reason === 'entitlementMissing'
        ? reason
        : o.available === true
          ? null
          : 'moduleMissing',
    canListApps: o.canListApps === true,
    usesSystemPicker: o.usesSystemPicker === true,
    supportsSchedules: o.supportsSchedules === true,
    supportsUsageLimits: o.supportsUsageLimits === true,
    canReadUsage: o.canReadUsage === true,
  };
}

function parseApps(json: string): InstalledApp[] {
  const value = parse(json);
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): InstalledApp[] => {
    const e = record(entry);
    if (typeof e.packageName !== 'string' || typeof e.label !== 'string') return [];
    return [{ packageName: e.packageName, label: e.label, iconUri: typeof e.iconUri === 'string' ? e.iconUri : null }];
  });
}

function parsePicked(json: string | null): PickedSelection | null {
  if (json === null) return null;
  const o = record(parse(json));
  return { appCount: count(o.appCount), categoryCount: count(o.categoryCount), domainCount: count(o.domainCount) };
}

/** Parses the native screen time report; anything malformed is left out. */
export function parseDailyUsage(json: string | null, dayCount: number): DailyUsageReport | null {
  const o = record(parse(json));
  const rawDays: unknown = o.days;
  if (!Array.isArray(rawDays)) return null;
  const days = Array.from({ length: dayCount }, (_, index) => {
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(record(rawDays[index]))) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) result[key] = value;
    }
    return result;
  });
  const apps: DailyUsageReport['apps'] = {};
  for (const [key, value] of Object.entries(record(o.apps))) {
    const app = record(value);
    apps[key] = {
      label: typeof app.label === 'string' && app.label ? app.label : key,
      category: parseScreenTimeCategory(app.category) ?? 'other',
    };
  }
  return { days, apps };
}

/** Adapter over the `TatakaeBlocking` module. Every call is real: nothing is simulated in JS. */
export function createNativeProvider(module: TatakaeBlockingNativeModule): BlockerProvider {
  return {
    getCapabilities: async () => parseCapabilities(await module.getCapabilitiesAsync()),
    getAuthorization: async () => parseAuthorization(await module.getAuthorizationAsync()),
    requestAuthorization: async (permission) => parseAuthorization(await module.requestAuthorizationAsync(permission)),
    listApps: async () => parseApps(await module.listAppsAsync()),
    pickApps: async (selectionId) => parsePicked(await module.pickAppsAsync(selectionId)),
    forgetSelection: (selectionId) => module.forgetSelectionAsync(selectionId),
    setRules: async (rules, texts) =>
      parseNativeState(await module.setRulesAsync(JSON.stringify(rules), JSON.stringify(texts))),
    getState: async () => parseNativeState(await module.getStateAsync()),
    getUsage: async (packages, from, to) => {
      const o = record(parse(await module.getUsageAsync(JSON.stringify(packages), from, to)));
      const result: Record<string, number> = {};
      for (const [key, value] of Object.entries(o)) if (typeof value === 'number') result[key] = value;
      return result;
    },
    getDailyUsage: async (boundaries) => {
      if (!module.getDailyUsageAsync || boundaries.length < 2) return null;
      return parseDailyUsage(await module.getDailyUsageAsync(JSON.stringify(boundaries)), boundaries.length - 1);
    },
  };
}

/** iOS / Android: the native module when it is compiled in, otherwise an honest "unavailable". */
export function createPlatformBlockerProvider(): BlockerProvider {
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
  if (platform === 'web') return createUnavailableProvider('web', 'platform');
  if (!TatakaeBlocking) return createUnavailableProvider(platform, 'moduleMissing');
  return createNativeProvider(TatakaeBlocking);
}
