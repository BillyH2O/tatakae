import type { Href } from 'expo-router';

import { type BackRouter, goBackOr } from '../goBackOr';

function fakeRouter(canGoBack: boolean) {
  const calls: string[] = [];
  const router: BackRouter = {
    canGoBack: () => canGoBack,
    back: () => calls.push('back'),
    replace: (href) => calls.push(`replace:${String(href)}`),
  };
  return { router, calls };
}

describe('goBackOr', () => {
  it('goes back when a screen is under this one', () => {
    const { router, calls } = fakeRouter(true);
    goBackOr(router, '/quests' as Href);
    expect(calls).toEqual(['back']);
  });

  it('opens the fallback when the screen was opened directly', () => {
    const { router, calls } = fakeRouter(false);
    goBackOr(router, '/quests' as Href);
    expect(calls).toEqual(['replace:/quests']);
  });
});
