import { useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';

import { ScreenActiveContext, useScreenActive } from '../../hooks/useScreenActive';

/**
 * Wraps a navigator screen (`screenLayout`): queries and clocks below it pause while the screen is
 * hidden, and catch up when it is shown again.
 */
export function ScreenActivity({ children }: { children: ReactNode }) {
  const parentActive = useScreenActive();
  const focused = useIsFocused();
  return <ScreenActiveContext.Provider value={parentActive && focused}>{children}</ScreenActiveContext.Provider>;
}
