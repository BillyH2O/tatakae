import { fetchWithTimeout } from '../fetchWithTimeout';

/** A server that never answers, but honours the abort signal like a real `fetch`. */
function hangingFetch(): typeof fetch {
  return ((_url: string, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    })) as typeof fetch;
}

describe('fetchWithTimeout', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    jest.useRealTimers();
  });

  it('gives up on a server that never answers', async () => {
    jest.useFakeTimers();
    global.fetch = hangingFetch();
    const call = fetchWithTimeout('https://example.test', {}, 1000);
    jest.advanceTimersByTime(1000);
    await expect(call).rejects.toThrow('aborted');
  });

  it('returns the response of a server that answers in time', async () => {
    const response = { ok: true } as Response;
    global.fetch = jest.fn(async () => response) as unknown as typeof fetch;
    await expect(fetchWithTimeout('https://example.test', {}, 1000)).resolves.toBe(response);
  });

  it('still lets the caller abort', async () => {
    global.fetch = hangingFetch();
    const caller = new AbortController();
    const call = fetchWithTimeout('https://example.test', { signal: caller.signal }, 60_000);
    caller.abort();
    await expect(call).rejects.toThrow('aborted');
  });
});
