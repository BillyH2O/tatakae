import { createContext, useContext } from 'react';

/**
 * False inside a screen that is mounted but not shown (a tab in the background, a stack screen
 * under another one). Outside any screen (header, tab bar, runtimes) it stays true.
 */
export const ScreenActiveContext = createContext(true);

/** Whether the screen this component belongs to is the one on display. */
export function useScreenActive(): boolean {
  return useContext(ScreenActiveContext);
}
