// Dynamic layer over app.json.
// - `TATAKAE_NO_BLOCKER=1` (EAS profile `development-noblocker`) builds iOS without the App Blocker:
//   no Family Controls entitlement and no shield / activity extensions. Ad Hoc builds cannot carry
//   Family Controls until Apple grants the distribution entitlement (docs/APP_BLOCKER.md §2); the
//   blocker then reports itself unavailable, everything else works.
// - Sentry: the source maps (what turns a minified crash into file + line) are uploaded at build
//   time only when the three EAS environment variables are there: `SENTRY_AUTH_TOKEN` (secret),
//   `SENTRY_ORG` and `SENTRY_PROJECT`. Without them the upload is skipped instead of failing the build.
const FAMILY_CONTROLS = 'com.apple.developer.family-controls';
const SENTRY_PLUGIN = '@sentry/react-native';

const pluginName = (p) => (Array.isArray(p) ? p[0] : p);

/** Plugin options for `@sentry/react-native`, read from the build environment. */
function sentryPluginOptions(env) {
  const organization = env.SENTRY_ORG?.trim();
  const project = env.SENTRY_PROJECT?.trim();
  const canUpload = Boolean(env.SENTRY_AUTH_TOKEN?.trim() && organization && project);
  return {
    ...(organization ? { organization } : {}),
    ...(project ? { project } : {}),
    disableAutoUpload: !canUpload || env.SENTRY_DISABLE_AUTO_UPLOAD === 'true',
  };
}

function withSentryUpload(config, env) {
  const options = sentryPluginOptions(env);
  return {
    ...config,
    plugins: (config.plugins ?? []).map((p) => (pluginName(p) === SENTRY_PLUGIN ? [SENTRY_PLUGIN, options] : p)),
  };
}

function withoutBlocker(config) {
  const entitlements = { ...config.ios?.entitlements };
  delete entitlements[FAMILY_CONTROLS];

  const eas = config.extra?.eas ?? {};
  return {
    ...config,
    ios: { ...config.ios, entitlements },
    plugins: (config.plugins ?? []).filter((p) => pluginName(p) !== '@bacons/apple-targets'),
    extra: {
      ...config.extra,
      eas: { ...eas, build: { ...eas.build, experimental: { ...eas.build?.experimental, ios: { appExtensions: [] } } } },
    },
  };
}

module.exports = ({ config }) => {
  const env = process.env;
  const withSentry = withSentryUpload(config, env);
  return env.TATAKAE_NO_BLOCKER === '1' ? withoutBlocker(withSentry) : withSentry;
};

module.exports.sentryPluginOptions = sentryPluginOptions;
