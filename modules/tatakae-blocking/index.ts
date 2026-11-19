import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';
import { Platform, type ViewProps } from 'react-native';

/**
 * Raw binding of the `TatakaeBlocking` native module (iOS: Screen Time frameworks, Android:
 * UsageStats foreground service + overlay). Structured values cross the bridge as JSON strings so
 * both platforms share one contract; `src/services/blocker/nativeProvider.ts` parses them.
 *
 * Null when the module is not compiled into the binary (web, Expo Go, an older build).
 */
export interface TatakaeBlockingNativeModule {
  getCapabilitiesAsync(): Promise<string>;
  getAuthorizationAsync(): Promise<string>;
  requestAuthorizationAsync(permission: string): Promise<string>;
  listAppsAsync(): Promise<string>;
  /** Resolves to null when the user cancels the picker. */
  pickAppsAsync(selectionId: string): Promise<string | null>;
  forgetSelectionAsync(selectionId: string): Promise<void>;
  setRulesAsync(rulesJson: string, stringsJson: string): Promise<string>;
  getStateAsync(): Promise<string>;
  getUsageAsync(packagesJson: string, fromMs: number, toMs: number): Promise<string>;
  /**
   * Screen time per local day: `boundariesJson` = [start of day 0, …, end of the last day] (ms).
   * Resolves to `{ days: [{ package: ms }…], apps: { package: { label, category } } }`; iOS returns
   * nothing (its minutes only reach the report view). Undefined on binaries built before it.
   */
  getDailyUsageAsync?(boundariesJson: string): Promise<string>;
  /** iOS builds that include the selection view. Undefined on older binaries and on Android. */
  hasSelectionView?: boolean;
  /** iOS builds that include the screen time report view. */
  hasScreenTimeReport?: boolean;
}

export const TatakaeBlocking = requireOptionalNativeModule<TatakaeBlockingNativeModule>('TatakaeBlocking');

/** Props of the iOS selection view (real names and icons of opaque Screen Time tokens). */
export interface TatakaeSelectionViewProps extends ViewProps {
  selectionId: string;
  /** "list": one row per chosen item with a switch. "preview": a row of icons. */
  mode: 'list' | 'preview';
  textColor: string;
  mutedColor: string;
  accentColor: string;
  /** Hairline between rows (colors.cellBorder). */
  separatorColor?: string;
  /** Change it to make the view read the selection again (after the picker closes). */
  revision: number;
  /** Preview row alignment. */
  align?: 'center' | 'leading';
  /** List copy drawn natively: group headings, the line under a category, each row's state for VoiceOver. */
  labels?: {
    categories: string;
    apps: string;
    websites: string;
    categoryHint: string;
    sealed: string;
    released: string;
  };
  onSelectionChange?: (event: { nativeEvent: { appCount: number; categoryCount: number; domainCount: number } }) => void;
  onContentHeight?: (event: { nativeEvent: { height: number } }) => void;
}

/**
 * iOS only, and only when this binary registers the view (an older development build has the
 * module but not the view); null everywhere else, so callers fall back to plain counts.
 */
export const TatakaeSelectionView: ComponentType<TatakaeSelectionViewProps> | null =
  Platform.OS === 'ios' && TatakaeBlocking?.hasSelectionView === true
    ? requireNativeView<TatakaeSelectionViewProps>('TatakaeBlocking')
    : null;

/** Props of the iOS screen time report (drawn by the DeviceActivityReport extension). */
export interface TatakaeScreenTimeViewProps extends ViewProps {
  fromMs: number;
  toMs: number;
  /** Theme colors (`#RRGGBB`: text, muted, figure, track, divider, series0…4) and `label.*` texts. */
  reportStyle: Record<string, string>;
}

/** iOS only, and only when this binary registers the report view; null everywhere else. */
export const TatakaeScreenTimeView: ComponentType<TatakaeScreenTimeViewProps> | null =
  Platform.OS === 'ios' && TatakaeBlocking?.hasScreenTimeReport === true
    ? requireNativeView<TatakaeScreenTimeViewProps>('TatakaeBlocking', 'TatakaeScreenTimeView')
    : null;

