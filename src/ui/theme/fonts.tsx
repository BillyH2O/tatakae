import { Cinzel_600SemiBold } from '@expo-google-fonts/cinzel';
import { CormorantGaramond_500Medium, CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond';
import { SourceSans3_400Regular, SourceSans3_500Medium } from '@expo-google-fonts/source-sans-3';
import { useFonts } from 'expo-font';
import { createContext, type ReactNode, useContext } from 'react';

/** Loaded typefaces. Names match the files registered by `useFonts`. */
export const font = {
  title: 'CormorantGaramond_600SemiBold',
  titleMedium: 'CormorantGaramond_500Medium',
  body: 'SourceSans3_400Regular',
  bodyMedium: 'SourceSans3_500Medium',
  button: 'Cinzel_600SemiBold',
} as const;

const FACE_MAP = {
  CormorantGaramond_500Medium,
  CormorantGaramond_600SemiBold,
  SourceSans3_400Regular,
  SourceSans3_500Medium,
  Cinzel_600SemiBold,
};

/** True once the faces are loaded, or failed to load (system fallbacks are used then). */
const FontsSettledContext = createContext(false);

export function useFontsSettled(): boolean {
  return useContext(FontsSettledContext);
}

/**
 * Loads the faces once at the root. Children render right away (the database opens meanwhile),
 * with system fallbacks until ready; the launch screen hides them until then.
 */
export function FontGate({ children }: { children: ReactNode }) {
  const [loaded, error] = useFonts(FACE_MAP);
  return <FontsSettledContext.Provider value={loaded || error !== null}>{children}</FontsSettledContext.Provider>;
}
