import { onboardingRunAccess, parseOnboardingVersionParam } from '../onboardingVersion';

describe('parseOnboardingVersionParam', () => {
  it('reads the numbered and named forms', () => {
    expect(parseOnboardingVersionParam('3')).toBe('v3');
    expect(parseOnboardingVersionParam('v10')).toBe('v10');
    expect(parseOnboardingVersionParam('1')).toBe('classic');
    expect(parseOnboardingVersionParam('classic')).toBe('classic');
  });

  it('ignores anything else', () => {
    expect(parseOnboardingVersionParam(undefined)).toBeNull();
    expect(parseOnboardingVersionParam('11')).toBeNull();
    expect(parseOnboardingVersionParam('vclassic')).toBeNull();
    expect(parseOnboardingVersionParam('../admin')).toBeNull();
  });
});

describe('onboardingRunAccess', () => {
  const base = { versionParam: undefined, preview: false, picked: 'classic' as const, shipped: 'classic' as const };

  it('plays the shipped run for a store user', () => {
    expect(onboardingRunAccess({ ...base, devTools: false })).toEqual({ kind: 'run', version: 'classic' });
    // Signed out, the admin answer is not needed: no wait on a plain launch.
    expect(onboardingRunAccess({ ...base, devTools: null })).toEqual({ kind: 'run', version: 'classic' });
  });

  it('refuses the test parameters from a deep link to a non-admin', () => {
    expect(onboardingRunAccess({ ...base, versionParam: '3', devTools: false })).toEqual({ kind: 'strip' });
    expect(onboardingRunAccess({ ...base, preview: true, devTools: false })).toEqual({ kind: 'strip' });
  });

  it('waits for the admin answer before honouring them', () => {
    expect(onboardingRunAccess({ ...base, versionParam: '3', devTools: null })).toEqual({ kind: 'wait' });
  });

  it('lets an admin or a dev build pick any run', () => {
    expect(onboardingRunAccess({ ...base, versionParam: '7', devTools: true })).toEqual({ kind: 'run', version: 'v7' });
    expect(onboardingRunAccess({ ...base, picked: 'v5', devTools: true })).toEqual({ kind: 'run', version: 'v5' });
    expect(onboardingRunAccess({ ...base, versionParam: 'junk', picked: 'v2', devTools: true })).toEqual({
      kind: 'run',
      version: 'v2',
    });
  });
});
