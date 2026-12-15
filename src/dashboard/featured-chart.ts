import type { Candle } from "@/dashboard/binance-message";
import {
  CANDLE_INTERVAL_MS,
  CHART_WINDOW_MS,
  DEFAULT_CANDLE_INTERVAL,
  type CandleInterval,
  type FeaturedCandleInterval,
} from "@/dashboard/candle-interval";
import {
  hasGap,
  mergeCandles,
  withLiveCandle,
} from "@/dashboard/candle-window";
import type { CoinSymbol, Ticker, TrackedCoin } from "@/tracked-coins";

/**
 * The Featured Card's Candle chart: the last 24 hours of Candles, oldest
 * first; `loading` while its Candle history is being fetched for a newly
 * selected interval; `unavailable` when the Candle history could not be
 * loaded.
 */
export type CandleChartView =
  | { state: "present"; candles: readonly Candle[] }
  | { state: "loading" }
  | { state: "unavailable" };

/**
 * A Candle history the chart needs from our server, which serves (and
 * caches) it per coin and interval; the browser never asks Binance.
 */
export type CandleHistoryRequest = {
  coin: Ticker;
  interval: FeaturedCandleInterval;
};

/**
 * The Featured Coin's Candle chart at the selected interval: a Candle
 * history merged with the live stream. Each method returns whether the
 * chart, its interval or the history it asks for changed.
 */
export type FeaturedChart = {
  view(): CandleChartView;
  interval(): FeaturedCandleInterval;
  request(): CandleHistoryRequest | null;
  /**
   * Starts afresh for the Featured Coin: the evaluation's history at the
   * default interval, otherwise one asked of our server.
   */
  restart(): void;
  /**
   * A newer evaluation arrived; `sameCoin` when it features the coin the
   * chart already shows.
   */
  evaluated(sameCoin: boolean): void;
  setInterval(interval: FeaturedCandleInterval): boolean;
  /**
   * The chart is unavailable: ask our server for its Candle history again,
   * showing it loading meanwhile.
   */
  retry(): boolean;
  /** A live Candle from the `@kline_<interval>` stream. */
  receive(
    symbol: CoinSymbol,
    interval: CandleInterval,
    candle: Candle,
  ): boolean;
  loaded(request: CandleHistoryRequest, candles: readonly Candle[] | null): boolean;
};

export function createFeaturedChart({
  interval: initialInterval,
  featuredCoin,
  evaluationCandles,
}: {
  interval: FeaturedCandleInterval;
  /** The Featured Coin, if any. */
  featuredCoin: () => TrackedCoin | undefined;
  /**
   * The latest evaluation's Candle history, at the default interval;
   * `null` when it failed or there is no evaluation.
   */
  evaluationCandles: () => readonly Candle[] | null;
}): FeaturedChart {
  let interval = initialInterval;
  let chart: CandleChartView = { state: "unavailable" };
  let request: CandleHistoryRequest | null = null;
  /**
   * Whether `request` is to fill a gap in a chart that is shown, rather
   * than to replace a chart that is loading.
   */
  let backfilling = false;

  function restart() {
    const featured = featuredCoin();
    backfilling = false;
    if (!featured) {
      chart = { state: "unavailable" };
      request = null;
    } else if (interval === DEFAULT_CANDLE_INTERVAL) {
      const candles = evaluationCandles();
      chart = candles ? { state: "present", candles } : { state: "unavailable" };
      request = null;
    } else {
      chart = { state: "loading" };
      request = { coin: featured.ticker, interval };
    }
  }

  /**
   * Asks our server for fresh Candle history when the chart has a gap, such
   * as between a Candle history fetched a while ago and the live Candles,
   * to merge in when it arrives. The chart keeps showing meanwhile.
   */
  function backfillGaps() {
    const featured = featuredCoin();
    if (
      chart.state !== "present" ||
      !featured ||
      request !== null ||
      !hasGap(chart.candles, CANDLE_INTERVAL_MS[interval])
    ) {
      return;
    }
    request = { coin: featured.ticker, interval };
    backfilling = true;
  }

  return {
    view: () => chart,
    interval: () => interval,
    request: () => request,
    restart,
    evaluated(sameCoin) {
      if (sameCoin && chart.state === "present") {
        // The chart the Featured Coin already has stays, live Candles and
        // all; the evaluation's history, at the default interval only, is
        // merged into it, and may still leave a gap to fill.
        const candles = evaluationCandles();
        if (interval === DEFAULT_CANDLE_INTERVAL && candles) {
          chart = {
            state: "present",
            candles: mergeCandles(candles, chart.candles, CHART_WINDOW_MS),
          };
          backfillGaps();
        }
      } else if (
        interval === DEFAULT_CANDLE_INTERVAL ||
        !sameCoin ||
        chart.state === "unavailable"
      ) {
        // A new coin, or one whose chart was unavailable, starts afresh.
        restart();
      }
    },
    setInterval(next) {
      if (next === interval) return false;
      interval = next;
      restart();
      return true;
    },
    retry() {
      const featured = featuredCoin();
      if (chart.state !== "unavailable" || !featured) return false;
      chart = { state: "loading" };
      request = { coin: featured.ticker, interval };
      backfilling = false;
      return true;
    },
    receive(symbol, candleInterval, candle) {
      // Only the Featured Coin's chart takes live Candles, and only one it
      // has a history for. A message from a subscription being switched
      // away from may still arrive.
      if (
        chart.state !== "present" ||
        symbol !== featuredCoin()?.symbol ||
        candleInterval !== interval
      ) {
        return false;
      }
      const lastOpen = chart.candles.at(-1)?.openTime ?? -Infinity;
      const candles = withLiveCandle(chart.candles, candle, CHART_WINDOW_MS);
      if (!candles) return false;
      chart = { state: "present", candles };
      // Candles missed in between, e.g. while the socket was down or since
      // the history was fetched, are asked for once per new Candle.
      if (candle.openTime > lastOpen) backfillGaps();
      return true;
    },
    loaded(loaded, candles) {
      if (
        loaded.coin !== request?.coin ||
        loaded.interval !== request.interval
      ) {
        return false;
      }
      request = null;
      if (backfilling) {
        // A failed backfill leaves the chart as it is; the next new Candle
        // asks again.
        if (candles && chart.state === "present") {
          chart = {
            state: "present",
            candles: mergeCandles(candles, chart.candles, CHART_WINDOW_MS),
          };
        }
      } else {
        chart = candles ? { state: "present", candles } : { state: "unavailable" };
      }
      return true;
    },
  };
}
