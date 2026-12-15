/**
 * The Coin Page model: the deep module that holds one Coin Page's product
 * logic, and the seam it is tested through. A sibling of the dashboard
 * model, it reuses the dashboard's parts (Connection Status, message
 * reading, formatting) rather than repeating them; everything a caller
 * needs is exported from here.
 */
import {
  CHART_RANGE_SPECS,
  chartRangeWindowMs,
  DEFAULT_CHART_RANGE,
  type ChartRange,
} from "@/coin-page/chart-range";
import {
  candleStream,
  readBinanceMessage,
  statsStream,
  type Candle,
  type Stats24h,
  type StreamName,
} from "@/dashboard/binance-message";
import { CANDLE_INTERVAL_MS } from "@/dashboard/candle-interval";
import {
  hasGap,
  mergeCandles,
  withLiveCandle,
} from "@/dashboard/candle-window";
import type { Clock } from "@/dashboard/clock";
import { createConnection, type SocketRequest } from "@/dashboard/connection";
import type {
  CandleChartView,
  CardData,
  DashboardView,
  Evaluation,
} from "@/dashboard/dashboard-model";
import {
  formatChange,
  formatPrice,
  formatStats,
  type CoinStats,
} from "@/dashboard/format";
import type { Ticker, TrackedCoin } from "@/tracked-coins";

export {
  CHART_RANGE_SPECS,
  CHART_RANGES,
  DEFAULT_CHART_RANGE,
  type ChartRange,
} from "@/coin-page/chart-range";
export type { Candle } from "@/dashboard/binance-message";
export type { Clock } from "@/dashboard/clock";
export type {
  CandleChartView,
  CardData,
  Evaluation,
} from "@/dashboard/dashboard-model";

/**
 * A Candle history the Coin Page's chart needs from our server, which
 * serves (and caches) it per coin and Chart Range; the browser never asks
 * Binance.
 */
export type CandleHistoryRequest = { coin: Ticker; range: ChartRange };

/**
 * A Chart Range's own stats, over its Candles: its change, from the first
 * Candle's open to the last one's close, signed, and its high and low.
 */
export type RangeStats = Pick<
  CoinStats,
  "change" | "direction" | "high" | "low"
>;

export type CoinPageView = {
  /** The Tracked Coin the page presents. */
  coin: TrackedCoin;
  /**
   * The coin's 24-hour stats, as its Coin Card shows them: `loading` until
   * its first data arrives, `missing` once it has waited too long, e.g. for
   * a delisted coin, `present` as soon as data arrives.
   */
  stats: CardData;
  /**
   * Whether the coin is the Featured Coin of the latest evaluation, and
   * since when (the evaluation time, epoch ms); `null` when it is not.
   */
  featured: { since: number } | null;
  /**
   * When the prices shown were current, epoch ms: the last live 24h stats,
   * else the evaluation's; `null` before any data.
   */
  pricesAsOf: number | null;
  /** The Chart Range the Candle chart covers. */
  chartRange: ChartRange;
  /**
   * The Candle chart over the Chart Range, oldest Candle first; `loading`
   * while its Candle history is on its way from our server, `unavailable`
   * when it could not be loaded.
   */
  chart: CandleChartView;
  /**
   * The Chart Range's stats, labelled with it (e.g. "7D" for "7D Change"):
   * `loading` with the chart, `missing` when its history failed, `present`
   * with the chart. `null` at 1D, where the 24-hour stats already tell it.
   */
  rangeStats: {
    label: string;
    data:
      | { state: "loading" }
      | { state: "missing" }
      | { state: "present"; stats: RangeStats };
  } | null;
  /**
   * The Candle history to fetch from our server and hand back with
   * `candleHistoryLoaded`: for a chart that is loading, or fresh history to
   * fill a gap in the chart shown; `null` when the chart needs none.
   */
  candleHistoryRequest: CandleHistoryRequest | null;
  /** The Connection Status, exactly as the dashboard has it. */
  connection: DashboardView["connection"];
  /**
   * The market stream socket the transport should hold: while it is
   * `null`, none, until the next reconnect is due; a new `attempt` means
   * open a fresh socket in place of any other.
   */
  socket: SocketRequest;
  /**
   * The Binance streams the socket should carry: the coin's `@ticker`, and
   * its `@kline_<interval>` at the Chart Range's Candle interval.
   */
  streams: readonly StreamName[];
};

/**
 * The Coin Page model: all of one Coin Page's product logic, with no React,
 * network or real clock. Its methods don't rely on `this`, so they can be
 * passed around.
 */
export type CoinPageModel = {
  /** Feed one raw WebSocket message, in Binance's wire shape. */
  receive(raw: string): void;
  /**
   * Take a new server evaluation. Only a newer one replaces the current
   * one; `null` (no evaluation) keeps it until there is one.
   */
  evaluate(evaluation: Evaluation | null): void;
  /** The socket the view asked for has opened. */
  socketOpened(): void;
  /**
   * The socket the view asked for has closed, errored or failed to open.
   * Reports after the first, until a new socket is asked for, are ignored.
   */
  socketClosed(): void;
  /**
   * Reconnect at once rather than wait out the backoff, e.g. when the
   * browser comes back online; nothing while a socket is held.
   */
  reconnectNow(): void;
  /**
   * Switch the Chart Range: the chart's Candle history is asked of our
   * server, showing it loading meanwhile, and the `@kline` stream moves to
   * the new range's Candle interval.
   */
  setChartRange(range: ChartRange): void;
  /**
   * The Candle history asked for in `candleHistoryRequest` has arrived, or
   * failed (`null`). One for a loading chart replaces it, or shows it
   * unavailable; one to fill a gap is merged with the live Candles, or
   * leaves the chart as it is. One no longer asked for is ignored.
   */
  candleHistoryLoaded(
    request: CandleHistoryRequest,
    candles: readonly Candle[] | null,
  ): void;
  /**
   * Ask again for the Candle history after it could not be loaded; nothing
   * while the chart is shown or loading.
   */
  retryCandleHistory(): void;
  /** Let the model act on the passage of time, read from its clock. */
  tick(): void;
  /**
   * When the view will next change on its own, so the caller can `tick()`
   * then; `null` when nothing is due.
   */
  nextTickAt(): number | null;
  /** The current view model; the same object until the view changes. */
  view(): CoinPageView;
  /** Be told whenever the view changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
};

/** How long the stats wait for their first data before they are missing. */
const MISSING_AFTER_MS = 15_000;

export function createCoinPageModel({
  coin,
  clock,
  evaluation = null,
  chartRange = DEFAULT_CHART_RANGE,
  candleHistory,
  logUnreadable = () => {},
}: {
  /** The Tracked Coin the page presents. */
  coin: TrackedCoin;
  clock: Clock;
  /** The Chart Range the page opens at, e.g. from a shared URL. */
  chartRange?: ChartRange;
  /**
   * The coin's Candle history at that Chart Range, as the server loaded it;
   * `null` when it failed. Left out, it is asked of our server.
   */
  candleHistory?: readonly Candle[] | null;
  /** The server's evaluation, or `null` when there is none. */
  evaluation?: Evaluation | null;
  /** Told about each discarded message that could not be read. */
  logUnreadable?: (raw: string, reason: string) => void;
}): CoinPageModel {
  const missingAt = clock.now() + MISSING_AFTER_MS;
  let waitedTooLong = false;
  /** The latest 24h stats from the live @ticker stream. */
  let liveStats: Stats24h | undefined;
  /** When the live @ticker stream last delivered 24h stats. */
  let liveStatsAt: number | null = null;
  /** The latest evaluation; its 24h stats snapshot stands in for live data. */
  let latest = evaluation;
  const connection = createConnection(clock);
  let range = chartRange;
  let chart: CandleChartView =
    candleHistory === undefined
      ? { state: "loading" }
      : candleHistory
        ? { state: "present", candles: candleHistory }
        : { state: "unavailable" };
  let request: CandleHistoryRequest | null =
    candleHistory === undefined ? { coin: coin.ticker, range } : null;
  /**
   * Whether `request` is to fill a gap in a chart that is shown, rather
   * than to replace a chart that is loading.
   */
  let backfilling = false;
  let current = render();
  const listeners = new Set<() => void>();

  function changed() {
    current = render();
    for (const listener of listeners) listener();
  }

  /**
   * Shows the chart loading while its Candle history is asked of our
   * server.
   */
  function loadHistory() {
    chart = { state: "loading" };
    request = { coin: coin.ticker, range };
    backfilling = false;
  }

  function render(): CoinPageView {
    const stats = liveStats ?? latest?.stats[coin.symbol];
    const status = connection.status();
    return {
      coin,
      stats: stats
        ? { state: "present", stats: formatStats(stats) }
        : { state: waitedTooLong ? "missing" : "loading" },
      featured:
        latest?.featured === coin.ticker ? { since: latest.evaluatedAt } : null,
      pricesAsOf: liveStatsAt ?? latest?.evaluatedAt ?? null,
      connection: {
        status,
        dimmed: status !== "live",
        stillConnecting: connection.stillConnecting(),
      },
      chartRange: range,
      chart,
      rangeStats:
        range === DEFAULT_CHART_RANGE
          ? null
          : { label: CHART_RANGE_SPECS[range].label, data: rangeStats(chart) },
      candleHistoryRequest: request,
      socket: connection.socket(),
      streams: [
        statsStream(coin.symbol),
        candleStream(coin.symbol, CHART_RANGE_SPECS[range].interval),
      ],
    };
  }

  return {
    receive(raw) {
      connection.heard();
      const message = readBinanceMessage(raw);
      switch (message.kind) {
        case "unreadable":
          logUnreadable(raw, message.reason);
          return;
        case "stats24h":
          if (message.symbol !== coin.symbol) return;
          liveStats = message.stats;
          liveStatsAt = clock.now();
          changed();
          return;
        case "candle": {
          // Only a chart that is shown takes live Candles, and only at its
          // Chart Range's interval: a message from a subscription being
          // switched away from may still arrive.
          const { interval } = CHART_RANGE_SPECS[range];
          if (
            chart.state !== "present" ||
            message.symbol !== coin.symbol ||
            message.interval !== interval
          ) {
            return;
          }
          const lastOpen = chart.candles.at(-1)?.openTime ?? -Infinity;
          const candles = withLiveCandle(
            chart.candles,
            message.candle,
            chartRangeWindowMs(range),
          );
          if (!candles) return;
          chart = { state: "present", candles };
          // Candles missed in between, e.g. while the socket was down or
          // since the history was fetched, are asked of our server once per
          // new Candle; the chart keeps showing meanwhile.
          if (
            message.candle.openTime > lastOpen &&
            request === null &&
            hasGap(candles, CANDLE_INTERVAL_MS[interval])
          ) {
            request = { coin: coin.ticker, range };
            backfilling = true;
          }
          changed();
          return;
        }
      }
    },
    evaluate(next) {
      if (!next) return;
      if (latest && next.evaluatedAt <= latest.evaluatedAt) return;
      latest = next;
      changed();
    },
    socketOpened() {
      if (connection.opened()) changed();
    },
    socketClosed() {
      if (connection.closed()) changed();
    },
    reconnectNow() {
      if (connection.reconnectNow()) changed();
    },
    setChartRange(next) {
      if (next === range) return;
      range = next;
      loadHistory();
      changed();
    },
    candleHistoryLoaded(loaded, candles) {
      if (loaded.coin !== request?.coin || loaded.range !== request.range) {
        return;
      }
      request = null;
      if (!backfilling) {
        chart = candles
          ? { state: "present", candles }
          : { state: "unavailable" };
      } else if (candles && chart.state === "present") {
        const windowMs = chartRangeWindowMs(range);
        chart = {
          state: "present",
          candles: mergeCandles(candles, chart.candles, windowMs),
        };
      }
      // A failed backfill leaves the chart as it is; the next new Candle
      // asks again.
      backfilling = false;
      changed();
    },
    retryCandleHistory() {
      if (chart.state !== "unavailable") return;
      loadHistory();
      changed();
    },
    tick() {
      let viewChanged = false;
      if (!waitedTooLong && clock.now() >= missingAt) {
        waitedTooLong = true;
        viewChanged = true;
      }
      if (connection.tick()) viewChanged = true;
      if (viewChanged) changed();
    },
    nextTickAt() {
      const due = [
        waitedTooLong ? null : missingAt,
        connection.nextTickAt(),
      ].filter((at) => at !== null);
      return due.length > 0 ? Math.min(...due) : null;
    },
    view() {
      return current;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** A Chart Range's stats over the chart's Candles, as the page shows them. */
function rangeStats(
  chart: CandleChartView,
): NonNullable<CoinPageView["rangeStats"]>["data"] {
  if (chart.state === "loading") return { state: "loading" };
  if (chart.state === "unavailable") return { state: "missing" };
  const { candles } = chart;
  const first = candles[0];
  const last = candles.at(-1);
  if (!first || !last) return { state: "missing" };
  return {
    state: "present",
    stats: {
      ...formatChange(((last.close - first.open) / first.open) * 100),
      high: formatPrice(Math.max(...candles.map((c) => c.high))),
      low: formatPrice(Math.min(...candles.map((c) => c.low))),
    },
  };
}
