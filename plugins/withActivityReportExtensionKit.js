/**
 * The DeviceActivityReport extension must ship as an ExtensionKit extension: App Store validation
 * (error 91179) rejects it in PlugIns/ as an NSExtension. @bacons/apple-targets has no type for it,
 * so after it generates the TatakaeActivityReport target this plugin:
 *   - switches the product type to `extensionkit-extension` (product `.appex`);
 *   - moves the product from "Embed Foundation Extensions" (PlugIns/) to
 *     "Embed ExtensionKit Extensions" ($(EXTENSIONS_FOLDER_PATH) = Extensions/).
 * The extension point itself is declared under EXAppExtensionAttributes in the target's Info.plist.
 *
 * Must be listed BEFORE "@bacons/apple-targets" in app.json: mods registered earlier run later,
 * so this runs once the target exists.
 */
const { withXcodeProjectBeta } = require('@bacons/apple-targets/build/with-bacons-xcode');
const { PBXCopyFilesBuildPhase } = require('@bacons/xcode');

const TARGET_NAME = 'TatakaeActivityReport';
const EXTENSIONKIT = 'com.apple.product-type.extensionkit-extension';

module.exports = function withActivityReportExtensionKit(config) {
  return withXcodeProjectBeta(config, (config) => {
    const project = config.modResults;
    const target = project.rootObject.props.targets.find((t) => t.props.name === TARGET_NAME);
    if (!target) return config;

    const productRef = target.props.productReference;
    target.props.productType = EXTENSIONKIT;
    productRef.props.explicitFileType = 'wrapper.extensionkit-extension';
    productRef.props.path = `${TARGET_NAME}.appex`;

    const mainApp = project.rootObject.getMainAppTarget('ios');
    let buildFile = null;
    for (const phase of mainApp.props.buildPhases) {
      if (!PBXCopyFilesBuildPhase.is(phase) || phase.props.name === 'Embed ExtensionKit Extensions') continue;
      const file = phase.getBuildFile(productRef);
      if (file) {
        buildFile = file;
        phase.props.files = phase.props.files.filter((f) => f !== file);
      }
    }
    if (!buildFile) throw new Error(`[withActivityReportExtensionKit] ${TARGET_NAME} is not embedded in the app`);

    // Returns (or creates) "Embed ExtensionKit Extensions" now that the product type is ExtensionKit.
    const extensionKitPhase = mainApp.getCopyBuildPhaseForTarget(target);
    if (!extensionKitPhase.getBuildFile(productRef)) extensionKitPhase.props.files.push(buildFile);
    return config;
  });
};
