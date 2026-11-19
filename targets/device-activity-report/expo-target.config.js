/**
 * Screen time report extension (DeviceActivityReport). Generated into the Xcode project by
 * @bacons/apple-targets at prebuild.
 *
 * apple-targets has no "device-activity-report" type: `location-push` is used only because it adds
 * no framework, entitlement or build setting of its own. The real extension point comes from the
 * committed Info.plist (`com.apple.deviceactivityui.report-extension`), which apple-targets keeps.
 * Prebuild with `--clean` (EAS does): an incremental prebuild cannot recognise this target and
 * would add it twice.
 */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'location-push',
  name: 'TatakaeActivityReport',
  bundleIdentifier: '.activityreport',
  deploymentTarget: '16.4',
  frameworks: ['DeviceActivity', 'ManagedSettings', 'FamilyControls', 'SwiftUI', 'Charts'],
  entitlements: {
    'com.apple.developer.family-controls': true,
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
