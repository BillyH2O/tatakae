/** App Blocker extension (Screen Time). Generated into the Xcode project by @bacons/apple-targets at prebuild. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'shield-config',
  name: 'TatakaeShieldConfig',
  bundleIdentifier: '.shieldconfig',
  deploymentTarget: '16.4',
  // Shield icon: the game's green crystal, loaded with UIImage(named: "ShieldCrystal").
  // Path relative to this target folder: @bacons/apple-targets joins it to the target dir itself.
  images: { ShieldCrystal: '../../assets/images/header/cristal-vert.png' },
  frameworks: ['DeviceActivity', 'ManagedSettings', 'ManagedSettingsUI', 'FamilyControls', 'UserNotifications'],
  entitlements: {
    'com.apple.developer.family-controls': true,
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
