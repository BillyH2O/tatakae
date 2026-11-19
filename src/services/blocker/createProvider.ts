import { createPlatformBlockerProvider } from './nativeProvider';
import type { BlockerProvider } from './provider';

/** Native (iOS / Android): the `TatakaeBlocking` module, if compiled in. Web uses `createProvider.web.ts`. */
export function createBlockerProvider(): BlockerProvider {
  return createPlatformBlockerProvider();
}
