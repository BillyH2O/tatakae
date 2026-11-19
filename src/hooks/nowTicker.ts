import { AppState, type NativeEventSubscription } from 'react-native';

import type { Clock } from '../services/clock';

/** A tick lands this long after its boundary, so a value that changes on the boundary has changed. */
export const TICK_MARGIN_MS = 20;

type Listener = (now: number) => void;

interface Ticker {
  listeners: Set<Listener>;
  timer: ReturnType<typeof setTimeout> | null;
  appState: NativeEventSubscription | null;
}

/** One timer per (clock, interval, phase): every subscriber updates in the same render pass. */
const tickers = new Map<Clock, Map<string, Ticker>>();

const phaseOf = (intervalMs: number, anchorMs: number) => ((anchorMs % intervalMs) + intervalMs) % intervalMs;

/** Ticks fall on `anchorMs + k × intervalMs` (plus the margin). This numbers them. */
export function tickIndex(t: number, intervalMs: number, anchorMs: number): number {
  return Math.floor((t - phaseOf(intervalMs, anchorMs) - TICK_MARGIN_MS) / intervalMs);
}

export function msUntilNextTick(now: number, intervalMs: number, anchorMs: number): number {
  const into = (((now - phaseOf(intervalMs, anchorMs) - TICK_MARGIN_MS) % intervalMs) + intervalMs) % intervalMs;
  return intervalMs - into;
}

function notify(ticker: Ticker, now: number): void {
  for (const listener of [...ticker.listeners]) listener(now);
}

function schedule(ticker: Ticker, clock: Clock, intervalMs: number, anchorMs: number): void {
  if (ticker.timer) clearTimeout(ticker.timer);
  ticker.timer = setTimeout(() => {
    ticker.timer = null;
    notify(ticker, clock.now());
    schedule(ticker, clock, intervalMs, anchorMs);
  }, msUntilNextTick(clock.now(), intervalMs, anchorMs));
}

/**
 * Calls `listener` with the current instant on every tick, and right away when the app returns to
 * the foreground or when a tick was missed since `shownAt` (the value the subscriber displays).
 */
export function subscribeNow(
  clock: Clock,
  intervalMs: number,
  anchorMs: number,
  shownAt: number,
  listener: Listener,
): () => void {
  const key = `${intervalMs}:${phaseOf(intervalMs, anchorMs)}`;
  let byKey = tickers.get(clock);
  if (!byKey) {
    byKey = new Map();
    tickers.set(clock, byKey);
  }
  let ticker = byKey.get(key);
  if (!ticker) {
    const created: Ticker = { listeners: new Set(), timer: null, appState: null };
    created.appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      notify(created, clock.now());
      schedule(created, clock, intervalMs, anchorMs);
    });
    schedule(created, clock, intervalMs, anchorMs);
    byKey.set(key, created);
    ticker = created;
  }
  ticker.listeners.add(listener);

  const now = clock.now();
  if (tickIndex(now, intervalMs, anchorMs) !== tickIndex(shownAt, intervalMs, anchorMs)) listener(now);

  const watched = ticker;
  const owner = byKey;
  return () => {
    watched.listeners.delete(listener);
    if (watched.listeners.size > 0) return;
    if (watched.timer) clearTimeout(watched.timer);
    watched.timer = null;
    watched.appState?.remove();
    owner.delete(key);
    if (owner.size === 0) tickers.delete(clock);
  };
}
