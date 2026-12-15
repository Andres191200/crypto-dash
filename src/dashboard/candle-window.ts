import type { Candle } from "@/dashboard/binance-message";

/**
 * How a Candle chart keeps its Candles: a window of time ending at the
 * current Candle, fed by a Candle history and the live `@kline` stream.
 * Shared by the Featured Card's chart (24 hours) and the Coin Page's (its
 * Chart Range).
 */

/** The Candles of the `windowMs` up to the last one. */
export function trimToWindow(
  candles: readonly Candle[],
  windowMs: number,
): Candle[] {
  const windowStart = (candles.at(-1)?.openTime ?? 0) - windowMs;
  return candles.filter((candle) => candle.openTime > windowStart);
}

/**
 * The chart's Candles with a live Candle applied: one with the current
 * Candle's open time replaces it, a newer one is appended and pushes the
 * oldest out of the window; `null` for an older one, which changes nothing.
 */
export function withLiveCandle(
  candles: readonly Candle[],
  candle: Candle,
  windowMs: number,
): Candle[] | null {
  const lastOpen = candles.at(-1)?.openTime ?? -Infinity;
  if (candle.openTime === lastOpen) return [...candles.slice(0, -1), candle];
  if (candle.openTime > lastOpen) {
    return trimToWindow([...candles, candle], windowMs);
  }
  return null;
}

/**
 * A Candle history merged with the chart's Candles: the history's, except
 * from its last Candle on, where the chart's (live) Candles win, so newer
 * ones are kept and the current one stays as the stream last told it.
 */
export function mergeCandles(
  history: readonly Candle[],
  shown: readonly Candle[],
  windowMs: number,
): Candle[] {
  const from = history.at(-1)?.openTime ?? -Infinity;
  const byOpenTime = new Map(history.map((c) => [c.openTime, c]));
  for (const candle of shown) {
    if (candle.openTime >= from) byOpenTime.set(candle.openTime, candle);
  }
  return trimToWindow(
    [...byOpenTime.values()].toSorted((a, b) => a.openTime - b.openTime),
    windowMs,
  );
}

/** Whether some Candles are missing between the first and the last. */
export function hasGap(
  candles: readonly Candle[],
  intervalMs: number,
): boolean {
  return candles.some(
    (candle, i) =>
      i > 0 && candle.openTime - candles[i - 1].openTime > intervalMs,
  );
}
