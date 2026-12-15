import type { Candle } from "@/dashboard/binance-message";

/**
 * How a Candle chart keeps its Candles: a window of time ending at the
 * current Candle, fed by a Candle history from our server and the live
 * `@kline` stream, with any gap between them filled from our server.
 * Shared by the Featured Card's chart (24 hours) and the Coin Page's (its
 * Chart Range).
 */

/**
 * A Candle chart: its Candles, oldest first; `loading` while its Candle
 * history is on its way from our server; `unavailable` when it could not
 * be loaded.
 */
export type CandleChartView =
  | { state: "present"; candles: readonly Candle[] }
  | { state: "loading" }
  | { state: "unavailable" };

/**
 * A Candle chart's window: what it shows, and the Candle history it asks
 * our server for, either to replace a chart that is loading or to fill a
 * gap in the one shown. `R` names a Candle history as the page asks for
 * it, e.g. by coin and Chart Range.
 */
export type CandleWindow<R> = {
  view(): CandleChartView;
  /** The Candle history to ask our server for; `null` for none. */
  request(): R | null;
  /** Shows `candles`, or the chart unavailable for `null`; asks for none. */
  show(candles: readonly Candle[] | null): void;
  /** Shows the chart loading while `request` is asked of our server. */
  load(request: R): void;
  /**
   * A live Candle for the chart, at its interval; returns whether it
   * changed the chart, which only a chart that is shown takes. Candles
   * missed in between, e.g. while the socket was down or since the history
   * was fetched, are asked for once per new Candle; the chart keeps
   * showing meanwhile.
   */
  receive(candle: Candle): boolean;
  /**
   * Merges a Candle history into the chart shown, e.g. a newer
   * evaluation's, asking for any gap it still leaves.
   */
  merge(history: readonly Candle[]): void;
  /**
   * The Candle history asked for has arrived, or failed (`null`); returns
   * whether it was the one asked for, as any other is ignored. One for a
   * loading chart replaces it, or shows it unavailable; one to fill a gap
   * is merged with the live Candles, or leaves the chart as it is.
   */
  loaded(request: R, candles: readonly Candle[] | null): boolean;
};

export function createCandleWindow<R extends Record<string, unknown>>({
  windowMs,
  intervalMs,
  gapRequest,
}: {
  /** The time the chart keeps, in ms. */
  windowMs: () => number;
  /** The length of one of the chart's Candles, in ms. */
  intervalMs: () => number;
  /** The Candle history that fills a gap in the chart; `null` for none. */
  gapRequest: () => R | null;
}): CandleWindow<R> {
  let chart: CandleChartView = { state: "unavailable" };
  let request: R | null = null;
  /**
   * Whether `request` is to fill a gap in a chart that is shown, rather
   * than to replace a chart that is loading.
   */
  let backfilling = false;

  function backfillGaps() {
    if (
      chart.state !== "present" ||
      request !== null ||
      !hasGap(chart.candles, intervalMs())
    ) {
      return;
    }
    request = gapRequest();
    backfilling = request !== null;
  }

  return {
    view: () => chart,
    request: () => request,
    show(candles) {
      chart = candles ? { state: "present", candles } : { state: "unavailable" };
      request = null;
      backfilling = false;
    },
    load(next) {
      chart = { state: "loading" };
      request = next;
      backfilling = false;
    },
    receive(candle) {
      if (chart.state !== "present") return false;
      const lastOpen = chart.candles.at(-1)?.openTime ?? -Infinity;
      const candles = withLiveCandle(chart.candles, candle, windowMs());
      if (!candles) return false;
      chart = { state: "present", candles };
      if (candle.openTime > lastOpen) backfillGaps();
      return true;
    },
    merge(history) {
      if (chart.state !== "present") return;
      chart = {
        state: "present",
        candles: mergeCandles(history, chart.candles, windowMs()),
      };
      backfillGaps();
    },
    loaded(loaded, candles) {
      if (request === null || !sameRequest(loaded, request)) return false;
      request = null;
      if (!backfilling) {
        chart = candles
          ? { state: "present", candles }
          : { state: "unavailable" };
      } else if (candles && chart.state === "present") {
        chart = {
          state: "present",
          candles: mergeCandles(candles, chart.candles, windowMs()),
        };
      }
      // A failed backfill leaves the chart as it is; the next new Candle
      // asks again.
      backfilling = false;
      return true;
    },
  };
}

/** Whether two Candle history requests ask for the same history. */
function sameRequest(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => a[key] === b[key])
  );
}

/** The Candles of the `windowMs` up to the last one. */
function trimToWindow(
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
function withLiveCandle(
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
function mergeCandles(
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
function hasGap(
  candles: readonly Candle[],
  intervalMs: number,
): boolean {
  return candles.some(
    (candle, i) =>
      i > 0 && candle.openTime - candles[i - 1].openTime > intervalMs,
  );
}
