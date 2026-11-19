import { type BlockerProvider, createUnavailableProvider } from './provider';

/** Browsers cannot restrict other apps: the App Blocker says so and stays off. */
export function createBlockerProvider(): BlockerProvider {
  return createUnavailableProvider('web', 'platform');
}
