import appJson from '../app.json';
import pkg from '../package.json';

describe('app identity', () => {
  it('uses the exact Tatakae name everywhere', () => {
    expect(appJson.expo.name).toBe('Tatakae');
    expect(appJson.expo.slug).toBe('tatakae');
    expect(appJson.expo.scheme).toBe('tatakae');
    expect(pkg.name).toBe('tatakae');
    expect(appJson.expo.ios.bundleIdentifier).toBe('com.billyh2o.tatakae');
    expect(appJson.expo.android.package).toBe('com.billyh2o.tatakae');
  });
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const appConfig = require('../app.config.js') as ((ctx: { config: typeof appJson.expo }) => typeof appJson.expo) & {
  sentryPluginOptions: (env: Record<string, string | undefined>) => Record<string, unknown>;
};

describe('Sentry source maps upload', () => {
  const full = { SENTRY_AUTH_TOKEN: 'sntrys_x', SENTRY_ORG: 'billy', SENTRY_PROJECT: 'tatakae' };

  it('uploads when the token, org and project are all set', () => {
    expect(appConfig.sentryPluginOptions(full)).toEqual({ organization: 'billy', project: 'tatakae', disableAutoUpload: false });
  });

  it('skips the upload (never fails the build) when one is missing', () => {
    expect(appConfig.sentryPluginOptions({ ...full, SENTRY_AUTH_TOKEN: undefined })).toMatchObject({ disableAutoUpload: true });
    expect(appConfig.sentryPluginOptions({ ...full, SENTRY_PROJECT: ' ' })).toMatchObject({ disableAutoUpload: true });
    expect(appConfig.sentryPluginOptions({})).toEqual({ disableAutoUpload: true });
  });

  it('still honours an explicit opt-out', () => {
    expect(appConfig.sentryPluginOptions({ ...full, SENTRY_DISABLE_AUTO_UPLOAD: 'true' })).toMatchObject({ disableAutoUpload: true });
  });

  it('passes the options to the Sentry plugin and keeps the others', () => {
    const resolved = appConfig({ config: appJson.expo });
    const sentry = resolved.plugins.find((p) => Array.isArray(p) && p[0] === '@sentry/react-native');
    expect(sentry).toEqual(['@sentry/react-native', expect.objectContaining({ disableAutoUpload: expect.any(Boolean) })]);
    expect(resolved.plugins).toHaveLength(appJson.expo.plugins.length);
  });
});
