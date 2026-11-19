import { useCallback, useEffect, useState } from 'react';

import { PRODUCT } from '../../config/product';
import { resendWaitSeconds } from '../../domain/auth';
import { systemClock } from '../../services/clock';

/**
 * Seconds left before another email code may be requested. `markSent` starts the wait; pass the
 * time of a code sent by the previous page so the wait carries over.
 */
export function useResendCooldown(initialSentAt: number | null): [secondsLeft: number, markSent: () => void] {
  const [sentAt, setSentAt] = useState<number | null>(initialSentAt);
  const [now, setNow] = useState(() => systemClock.now());
  const left = resendWaitSeconds(sentAt, now, PRODUCT.auth.resendCooldownSec);

  const waiting = left > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(systemClock.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const markSent = useCallback(() => {
    const at = systemClock.now();
    setSentAt(at);
    setNow(at);
  }, []);

  return [left, markSent];
}
