import { rulesBlockingAt } from '../domain/blocker/rules';
import type { DailyUsageReport } from '../domain/screenTime';
import type {
  BlockerAuthorization,
  BlockerCapabilities,
  BlockerPermission,
  NativeBlockState,
  NativeRule,
} from '../domain/blocker/types';
import type { BlockerProvider, InstalledApp, PickedSelection } from '../services/blocker/provider';
import type { Clock } from '../services/clock';

/**
 * Test double of the native module. It models the *contract* (rule set in, enforced ids out,
 * evaluated against the fake clock); it proves nothing about real OS enforcement, which can only be
 * verified on a device (see docs/APP_BLOCKER.md).
 */
export interface FakeBlockerProvider extends BlockerProvider {
  rules: NativeRule[];
  missing: BlockerPermission[];
  /** Simulates the OS refusing to apply restrictions (e.g. revoked entitlement). */
  refuseEnforcement: boolean;
  /** Daily-limit rule ids whose allowance is exhausted. */
  reachedLimits: Set<string>;
  setRulesCalls: number;
  apps: InstalledApp[];
  nextPick: PickedSelection | null;
  usage: Record<string, number>;
  /** What `getDailyUsage` answers (Android only); null = not measurable. */
  dailyUsage: DailyUsageReport | null;
  dailyUsageCalls: number[][];
}

export function createFakeBlockerProvider(
  clock: Clock,
  options: { platform?: 'ios' | 'android'; available?: boolean } = {},
): FakeBlockerProvider {
  const platform = options.platform ?? 'android';
  const capabilities: BlockerCapabilities = {
    platform,
    available: options.available ?? true,
    unavailableReason: options.available === false ? 'moduleMissing' : null,
    canListApps: platform === 'android',
    usesSystemPicker: platform === 'ios',
    supportsSchedules: true,
    supportsUsageLimits: true,
    canReadUsage: platform === 'android',
  };
  const fake: FakeBlockerProvider = {
    rules: [],
    missing: [],
    refuseEnforcement: false,
    reachedLimits: new Set(),
    setRulesCalls: 0,
    apps: [],
    nextPick: null,
    usage: {},
    dailyUsage: null,
    dailyUsageCalls: [],
    getCapabilities: async () => capabilities,
    getAuthorization: async (): Promise<BlockerAuthorization> => ({ missing: [...fake.missing], degraded: [] }),
    requestAuthorization: async (permission) => {
      fake.missing = fake.missing.filter((entry) => entry !== permission);
      return { missing: [...fake.missing], degraded: [] };
    },
    listApps: async () => fake.apps,
    pickApps: async () => fake.nextPick,
    forgetSelection: async () => undefined,
    setRules: async (rules) => {
      fake.setRulesCalls += 1;
      fake.rules = rules.map((rule) => ({ ...rule }));
      return fake.getState();
    },
    getState: async (): Promise<NativeBlockState> => {
      const now = clock.now();
      const enforcing = capabilities.available && fake.missing.length === 0 && !fake.refuseEnforcement;
      return {
        enforcedRuleIds: enforcing ? rulesBlockingAt(fake.rules, now, fake.reachedLimits).map((rule) => rule.id) : [],
        armedRuleIds: fake.rules.map((rule) => rule.id),
        errors: fake.refuseEnforcement ? [{ ruleId: null, message: 'refused' }] : [],
        checkedAt: now,
      };
    },
    getUsage: async (packages) => {
      const result: Record<string, number> = {};
      for (const name of packages) if (fake.usage[name] !== undefined) result[name] = fake.usage[name] ?? 0;
      return result;
    },
    getDailyUsage: async (boundaries) => {
      fake.dailyUsageCalls.push([...boundaries]);
      return platform === 'android' && capabilities.available && !fake.missing.includes('usageAccess')
        ? fake.dailyUsage
        : null;
    },
  };
  return fake;
}
