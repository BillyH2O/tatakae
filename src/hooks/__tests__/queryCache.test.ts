import type { SqlDb } from '../../db/SqlDb';
import { dataEvents } from '../../services/dataEvents';
import { peekQuery, type QuerySnapshot, refetchQuery, subscribeQuery } from '../queryCache';

/** Each test gets its own database object, so caches never leak between tests. */
const newDb = () => ({}) as SqlDb;

/** A fetcher whose reads stay pending until `resolve` is called, in order. */
function controlledFetcher<T>() {
  const pending: ((value: T) => void)[] = [];
  const fetcher = jest.fn(
    () =>
      new Promise<T>((resolve) => {
        pending.push(resolve);
      }),
  );
  return {
    fetcher,
    resolveNext: async (value: T) => {
      pending.shift()?.(value);
      await flush();
    },
    pendingCount: () => pending.length,
  };
}

async function flush() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

function recorder<T>() {
  const seen: QuerySnapshot<T>[] = [];
  const last = (): QuerySnapshot<T> => {
    const snapshot = seen.at(-1);
    if (!snapshot) throw new Error('No snapshot received');
    return snapshot;
  };
  return { seen, listener: (snapshot: QuerySnapshot<T>) => seen.push(snapshot), last };
}

describe('queryCache', () => {
  it('runs one read for every subscriber of the same key and gives them the same result', async () => {
    const db = newDb();
    const read = controlledFetcher<number>();
    const a = recorder<number>();
    const b = recorder<number>();

    subscribeQuery(db, read.fetcher, read.fetcher, ['sessions'], true, a.listener);
    subscribeQuery(db, read.fetcher, read.fetcher, ['sessions'], true, b.listener);
    expect(read.fetcher).toHaveBeenCalledTimes(1);

    await read.resolveNext(42);
    expect(a.last()).toEqual({ data: 42, error: null, loading: false });
    expect(b.last()).toBe(a.last());
  });

  it('gives a later subscriber the cached result at once, without reading again', async () => {
    const db = newDb();
    const read = controlledFetcher<string>();
    subscribeQuery(db, 'k', read.fetcher, ['quests'], true, () => undefined);
    await read.resolveNext('done');

    expect(peekQuery(db, 'k').data).toBe('done');
    const late = recorder<string>();
    subscribeQuery(db, 'k', read.fetcher, ['quests'], true, late.listener);
    expect(late.seen).toHaveLength(1);
    expect(late.last().data).toBe('done');
    expect(read.fetcher).toHaveBeenCalledTimes(1);
  });

  it('reads again once after a write on a watched topic, and ignores other topics', async () => {
    const db = newDb();
    const read = controlledFetcher<number>();
    const sub = recorder<number>();
    subscribeQuery(db, 'k', read.fetcher, ['sessions'], true, sub.listener);
    await read.resolveNext(1);

    dataEvents.emit('quests');
    expect(read.fetcher).toHaveBeenCalledTimes(1);

    dataEvents.emit('sessions', 'xp');
    expect(read.fetcher).toHaveBeenCalledTimes(2);
    await read.resolveNext(2);
    expect(sub.last().data).toBe(2);
  });

  it('defers the read of a hidden screen until it is shown again', async () => {
    const db = newDb();
    const read = controlledFetcher<number>();
    const hidden = recorder<number>();
    const unsubscribe = subscribeQuery(db, 'k', read.fetcher, ['sessions'], true, hidden.listener);
    await read.resolveNext(1);
    unsubscribe();
    // The screen is now in the background (same subscriber, inactive).
    const unsubscribeHidden = subscribeQuery(db, 'k', read.fetcher, ['sessions'], false, hidden.listener);

    dataEvents.emit('sessions');
    dataEvents.emit('sessions');
    expect(read.fetcher).toHaveBeenCalledTimes(1);

    unsubscribeHidden();
    subscribeQuery(db, 'k', read.fetcher, ['sessions'], true, hidden.listener);
    expect(read.fetcher).toHaveBeenCalledTimes(2);
    await read.resolveNext(3);
    expect(hidden.last().data).toBe(3);
  });

  it('drops a result read before a write and reads again after it', async () => {
    const db = newDb();
    const read = controlledFetcher<string>();
    const sub = recorder<string>();
    subscribeQuery(db, 'k', read.fetcher, ['sessions'], true, sub.listener);

    dataEvents.emit('sessions');
    dataEvents.emit('sessions');
    // Never two reads at once: the second waits for the first.
    expect(read.pendingCount()).toBe(1);

    await read.resolveNext('before the write');
    expect(sub.seen).toHaveLength(0);
    expect(read.fetcher).toHaveBeenCalledTimes(2);

    await read.resolveNext('after the write');
    expect(sub.seen.map((snapshot) => snapshot.data)).toEqual(['after the write']);
  });

  it('forgets a result nobody watches as soon as its data changes', async () => {
    const db = newDb();
    const read = controlledFetcher<number>();
    const unsubscribe = subscribeQuery(db, 'k', read.fetcher, ['goals'], true, () => undefined);
    await read.resolveNext(1);
    unsubscribe();
    expect(peekQuery(db, 'k').data).toBe(1);

    dataEvents.emit('goals');
    expect(peekQuery(db, 'k')).toEqual({ data: undefined, error: null, loading: true });
    expect(read.fetcher).toHaveBeenCalledTimes(1);
  });

  it('keeps the previous data with the error, and retries for a new subscriber', async () => {
    const db = newDb();
    let fail = false;
    const fetcher = jest.fn(async () => {
      if (fail) throw new Error('disk');
      return 'ok';
    });
    const sub = recorder<string>();
    subscribeQuery(db, 'k', fetcher, ['profile'], true, sub.listener);
    await flush();

    fail = true;
    refetchQuery(db, 'k');
    await flush();
    expect(sub.last().data).toBe('ok');
    expect(sub.last().error?.message).toBe('disk');

    fail = false;
    subscribeQuery(db, 'k', fetcher, ['profile'], true, () => undefined);
    await flush();
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(sub.last()).toEqual({ data: 'ok', error: null, loading: false });
  });
});
