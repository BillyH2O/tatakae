import type { BlockerAuthorization, BlockerCapabilities, BlockerConfig, BlockerStatus, NativeBlockState } from './types';

export interface StatusInput {
  config: BlockerConfig;
  capabilities: BlockerCapabilities;
  authorization: BlockerAuthorization;
  /** The default selection has at least one app, category or domain. */
  hasSelection: boolean;
  /** Last state read from the native module (null when it has not answered yet). */
  native: NativeBlockState | null;
  /** A Pomodoro session that requested blocking is paused (its restriction is released). */
  pomodoroPaused: boolean;
  /** Enabled schedules exist and scheduling is on. */
  hasArmedSchedules: boolean;
}

/**
 * Single status shown in Settings, the App Blocker screen and the focus view. "Active" requires
 * the native module to report an enforced rule: the app never infers it.
 */
export function blockerStatus(input: StatusInput): BlockerStatus {
  if (!input.capabilities.available) return 'unavailable';
  if (!input.config.onboardingDone || !input.hasSelection) return 'notConfigured';
  if (!input.config.enabled) return 'disabled';
  if (input.authorization.missing.length > 0) return 'permissionRequired';
  if (input.native && input.native.enforcedRuleIds.length > 0) return 'active';
  if (input.pomodoroPaused) return 'paused';
  if (input.hasArmedSchedules) return 'scheduled';
  return 'idle';
}

/** True only when the native module confirms that this exact rule is enforced. */
export function isRuleEnforced(native: NativeBlockState | null, id: string): boolean {
  return native !== null && native.enforcedRuleIds.includes(id);
}
