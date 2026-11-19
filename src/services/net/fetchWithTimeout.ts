/** Longest wait for a cloud server to answer; past it the call fails like an offline one. */
export const NETWORK_TIMEOUT_MS = 15_000;

/**
 * `fetch` that gives up after `timeoutMs`: a server that never answers (captive portal, dead
 * network) must not leave a sign-in or a sync waiting forever. Rejects like `fetch` does offline,
 * so callers' existing network-error handling applies.
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = NETWORK_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const outer = init.signal;
  const forward = () => controller.abort();
  outer?.addEventListener('abort', forward);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', forward);
  }
}
