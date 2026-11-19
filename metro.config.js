// Sentry's Expo config wraps Expo's default one: it stamps each bundle with a debug ID so the
// uploaded source maps match the crashes of that exact build.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const config = getSentryExpoConfig(__dirname);

// expo-sqlite on web ships SQLite as WebAssembly.
config.resolver.assetExts.push('wasm');

module.exports = config;
