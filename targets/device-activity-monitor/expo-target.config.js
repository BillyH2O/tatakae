/** App Blocker extension (Screen Time). Generated into the Xcode project by @bacons/apple-targets at prebuild. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'device-activity-monitor',
  name: 'TatakaeActivityMonitor',
  bundleIdentifier: '.activitymonitor',
  deploymentTarget: '16.4',
  frameworks: ['DeviceActivity', 'ManagedSettings', 'ManagedSettingsUI', 'FamilyControls', 'UserNotifications'],
  entitlements: {
    'com.apple.developer.family-controls': true,
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
