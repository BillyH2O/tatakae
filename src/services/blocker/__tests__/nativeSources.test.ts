/** @jest-environment node */
import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..', '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n');
const body = (source: string) => source.split('\n').slice(2).join('\n'); // skip the "keep in sync" header

describe('native sources', () => {
  it('keeps the two copies of BlockerCore.swift identical (app module and extensions)', () => {
    expect(body(read('targets/_shared/BlockerCore.swift'))).toBe(body(read('modules/tatakae-blocking/ios/BlockerCore.swift')));
  });

  it('uses the App Group declared in app.json', () => {
    const appJson = JSON.parse(read('app.json')) as {
      expo: { ios: { entitlements: Record<string, string[]> } };
    };
    const [group] = appJson.expo.ios.entitlements['com.apple.security.application-groups'] ?? [];
    expect(group).toBeDefined();
    expect(read('modules/tatakae-blocking/ios/BlockerCore.swift')).toContain(`static let appGroup = "${group}"`);
  });

  it('uses the same report context and style key in the app view and the report extension', () => {
    const view = read('modules/tatakae-blocking/ios/TatakaeScreenTimeView.swift');
    const extension = read('targets/device-activity-report/TatakaeActivityReport.swift');
    expect(view).toContain('static let reportContext = "tatakae.screenTime"');
    expect(extension).toContain('Self("tatakae.screenTime")');
    expect(view).toContain('static let styleKey = "tk.screenTimeStyle"');
    expect(extension).toContain('private let styleKey = "tk.screenTimeStyle"');
    expect(read('targets/device-activity-report/Info.plist')).toContain('com.apple.deviceactivityui.report-extension');
  });
});
