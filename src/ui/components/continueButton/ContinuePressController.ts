/** Starts a press, or reports that the control must ignore it. */
export type ContinueAction = () => void | Promise<void>;

export interface ContinuePressClock {
  now(): number;
  wait(ms: number): Promise<void>;
}

const systemClock: ContinuePressClock = {
  now: () => Date.now(),
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * Single-flight gate for the pill button. A second press is ignored until the action
 * settles, then the control accepts presses again after success or failure.
 */
export class ContinuePressController {
  private pending = false;

  isPending(): boolean {
    return this.pending;
  }

  /** Returns false when the control is disabled or a press is already running. */
  tryBegin(disabled: boolean): boolean {
    if (disabled || this.pending) return false;
    this.pending = true;
    return true;
  }

  finish(): void {
    this.pending = false;
  }
}

export async function runContinuePress(
  controller: ContinuePressController,
  disabled: boolean,
  action: ContinueAction,
  onPending: (pending: boolean) => void,
  options?: { reentryMs?: number; clock?: ContinuePressClock },
): Promise<void> {
  if (!controller.tryBegin(disabled)) return;
  const clock = options?.clock ?? systemClock;
  const reentryMs = options?.reentryMs ?? 0;
  onPending(true);
  const started = clock.now();
  try {
    await action();
  } finally {
    const remaining = Math.max(0, reentryMs - (clock.now() - started));
    if (remaining > 0) await clock.wait(remaining);
    controller.finish();
    onPending(false);
  }
}
