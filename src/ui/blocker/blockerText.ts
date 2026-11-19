import type { BlockerCapabilities, BlockerStatus } from '../../domain/blocker/types';
import { en } from '../../i18n/en';
import type { BlockerOverview } from '../../services/blockerService';

export function statusLabel(status: BlockerStatus): string {
  return en.blocker.status[status];
}

/** Precise reason the feature cannot run in this build / on this platform. */
export function unavailableReason(capabilities: BlockerCapabilities): string {
  return en.blocker.statusDetail.unavailable[capabilities.unavailableReason ?? 'moduleMissing'];
}

/**
 * Label of the focus screen. "Active" only when the native module confirmed the Pomodoro rule;
 * otherwise the session continues and the label says blocking is not confirmed.
 */
export function focusBlockingLabel(overview: BlockerOverview | undefined, sessionId: string): string {
  if (!overview || !overview.capabilities.available) return en.focus.blockingUnavailable;
  const pomodoro = overview.pomodoro;
  if (!pomodoro || pomodoro.sessionId !== sessionId || !pomodoro.requested || !overview.config.duringPomodoro) {
    return en.blocker.focusLabel.off;
  }
  if (pomodoro.paused) return en.blocker.focusLabel.paused;
  return pomodoro.enforced ? en.blocker.focusLabel.active : en.blocker.focusLabel.requested;
}
