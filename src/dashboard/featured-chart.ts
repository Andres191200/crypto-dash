import type { Candle } from "@/dashboard/binance-message";
import {
  CANDLE_INTERVAL_MS,
  CHART_WINDOW_MS,
  DEFAULT_CANDLE_INTERVAL,
  type CandleInterval,
  type FeaturedCandleInterval,
} from "@/dashboard/candle-interval";
import {
  createCandleWindow,
  type CandleChartView,
} from "@/dashboard/candle-window";
import type { CoinSymbol, Ticker, TrackedCoin } from "@/tracked-coins";

/**
 * A Candle history the chart needs from our server, which serves (and
 * caches) it per coin and interval; the browser never asks Binance.
 */
export type CandleHistoryRequest = {
  coin: Ticker;
  interval: FeaturedCandleInterval;
};

/**
 * The Featured Coin's Candle chart at the selected interval, over the last
 * 24 hours: a Candle history merged with the live stream. Each method
 * returns whether the chart, its interval or the history it asks for
 * changed.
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
  const chart = createCandleWindow({
    windowMs: () => CHART_WINDOW_MS,
    intervalMs: () => CANDLE_INTERVAL_MS[interval],
    gapRequest: historyRequest,
  });

  /** The Featured Coin's Candle history at the interval, if there is one. */
  function historyRequest(): CandleHistoryRequest | null {
    const featured = featuredCoin();
    return featured ? { coin: featured.ticker, interval } : null;
  }

  function restart() {
    const request = historyRequest();
    if (!request) chart.show(null);
    else if (interval === DEFAULT_CANDLE_INTERVAL) {
      chart.show(evaluationCandles());
    } else chart.load(request);
  }

  return {
    view: chart.view,
    interval: () => interval,
    request: chart.request,
    restart,
    evaluated(sameCoin) {
      const { state } = chart.view();
      if (sameCoin && state === "present") {
        // The chart the Featured Coin already has stays, live Candles and
        // all; the evaluation's history, at the default interval only, is
        // merged into it, and may still leave a gap to fill.
        const candles = evaluationCandles();
        if (interval === DEFAULT_CANDLE_INTERVAL && candles) {
          chart.merge(candles);
        }
      } else if (
        interval === DEFAULT_CANDLE_INTERVAL ||
        !sameCoin ||
        state === "unavailable"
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
      const request = historyRequest();
      if (chart.view().state !== "unavailable" || !request) return false;
      chart.load(request);
      return true;
    },
    receive(symbol, candleInterval, candle) {
      // Only the Featured Coin's chart takes live Candles, at its interval:
      // a message from a subscription being switched away from may still
      // arrive.
      if (symbol !== featuredCoin()?.symbol || candleInterval !== interval) {
        return false;
      }
      return chart.receive(candle);
    },
    loaded: chart.loaded,
  };
}
