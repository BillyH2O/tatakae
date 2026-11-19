import { createNativeProvider, parseAuthorization, parseNativeState } from '../nativeProvider';
import type { TatakaeBlockingNativeModule } from '../../../../modules/tatakae-blocking';
import { focusBlockingLabel } from '../../../ui/blocker/blockerText';
import { en } from '../../../i18n/en';
import type { BlockerOverview } from '../../blockerService';

describe('native payload parsing', () => {
  it('reads a well-formed state', () => {
    expect(
      parseNativeState(
        JSON.stringify({ enforcedRuleIds: ['manual:a'], armedRuleIds: ['manual:a'], errors: [{ ruleId: '', message: 'x' }], checkedAt: 5 }),
      ),
    ).toEqual({ enforcedRuleIds: ['manual:a'], armedRuleIds: ['manual:a'], errors: [{ ruleId: null, message: 'x' }], checkedAt: 5 });
  });

  it('treats anything malformed as "nothing enforced"', () => {
    for (const payload of [null, '', 'not json', '[]', '{"enforcedRuleIds":"manual:a"}', '{"enforcedRuleIds":[1,2]}']) {
      expect(parseNativeState(payload).enforcedRuleIds).toEqual([]);
    }
  });

  it('keeps only known permissions', () => {
    expect(parseAuthorization('{"missing":["overlay","root"],"degraded":["exactAlarm"]}')).toEqual({
      missing: ['overlay'],
      degraded: ['exactAlarm'],
    });
  });

  it('serialises rules for the module and parses its answer', async () => {
    const calls: string[] = [];
    const module: TatakaeBlockingNativeModule = {
      getCapabilitiesAsync: async () => '{"platform":"android","available":true,"canListApps":true}',
      getAuthorizationAsync: async () => '{"missing":[],"degraded":[]}',
      requestAuthorizationAsync: async () => '{"missing":[],"degraded":[]}',
      listAppsAsync: async () => '[{"packageName":"com.a","label":"A","iconUri":null},{"label":"broken"}]',
      pickAppsAsync: async () => null,
      forgetSelectionAsync: async () => undefined,
      setRulesAsync: async (rules) => {
        calls.push(rules);
        return '{"enforcedRuleIds":["manual:x"],"armedRuleIds":["manual:x"],"errors":[],"checkedAt":1}';
      },
      getStateAsync: async () => '{}',
      getUsageAsync: async () => '{"com.a":1000,"com.b":"x"}',
    };
    const provider = createNativeProvider(module);
    expect(await provider.getCapabilities()).toMatchObject({ platform: 'android', available: true, unavailableReason: null });
    expect(await provider.listApps()).toEqual([{ packageName: 'com.a', label: 'A', iconUri: null }]);
    const state = await provider.setRules(
      [{ id: 'manual:x', kind: 'window', selectionId: 'default', packages: ['com.a'], startAt: 0, endAt: 1 }],
      {} as never,
    );
    expect(JSON.parse(calls[0] ?? '[]')).toHaveLength(1);
    expect(state.enforcedRuleIds).toEqual(['manual:x']);
    expect(await provider.getUsage(['com.a', 'com.b'], 0, 1)).toEqual({ 'com.a': 1000 });
    // A binary built before screen time cannot measure it: null, never zeros.
    expect(await provider.getDailyUsage([0, 1])).toBeNull();
  });

  it('parses the daily screen time report and drops malformed entries', async () => {
    const module = {
      getDailyUsageAsync: async () =>
        '{"days":[{"com.a":60000,"com.b":"x"},{"com.a":-5}],"apps":{"com.a":{"label":"A","category":"social"},"com.b":{"category":"casino"}}}',
    } as unknown as TatakaeBlockingNativeModule;
    const provider = createNativeProvider(module);
    expect(await provider.getDailyUsage([0, 1, 2])).toEqual({
      days: [{ 'com.a': 60000 }, {}],
      apps: { 'com.a': { label: 'A', category: 'social' }, 'com.b': { label: 'com.b', category: 'other' } },
    });
  });
});

describe('focus screen label', () => {
  const overview = (pomodoro: BlockerOverview['pomodoro'], available = true) =>
    ({
      capabilities: { available },
      config: { duringPomodoro: true },
      pomodoro,
    }) as unknown as BlockerOverview;

  it('says "active" only when the native side confirmed this session’s restriction', () => {
    const base = { sessionId: 's', paused: false, requested: true, enforced: true };
    expect(focusBlockingLabel(overview(base), 's')).toBe(en.blocker.focusLabel.active);
    expect(focusBlockingLabel(overview({ ...base, enforced: false }), 's')).toBe(en.blocker.focusLabel.requested);
    expect(focusBlockingLabel(overview({ ...base, paused: true }), 's')).toBe(en.blocker.focusLabel.paused);
    expect(focusBlockingLabel(overview({ ...base, requested: false }), 's')).toBe(en.blocker.focusLabel.off);
    expect(focusBlockingLabel(overview(base, false), 's')).toBe(en.focus.blockingUnavailable);
    expect(focusBlockingLabel(undefined, 's')).toBe(en.focus.blockingUnavailable);
  });
});
