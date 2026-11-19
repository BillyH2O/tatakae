import { createContext, useContext } from 'react';

/** Playground view: the samples as they ship, or their frosted-glass version. */
const FrostContext = createContext(false);

export const PlaygroundFrostProvider = FrostContext.Provider;

/** True when the playground shows the frosted version of each sample. */
export function usePlaygroundFrost(): boolean {
  return useContext(FrostContext);
}
