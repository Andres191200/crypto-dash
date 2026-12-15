/**
 * The dashboard model: the deep module that holds all product logic, and
 * the seam it is tested through. Its parts live in focused modules beside
 * it (Connection Status, the grid's search and sort, the Featured Coin and
 * its Candle chart, formatting); everything a caller needs is exported
 * from here.
 */
import {
  candleStream,
  readBinanceMessage,
  statsStream,
  type Candle,
  type Stats24h,
  type StreamName,
} from "@/dashboard/binance-message";
import {
  DEFAULT_CANDLE_INTERVAL,
  type FeaturedCandleInterval,
} from "@/dashboard/candle-interval";
import type { Clock } from "@/dashboard/clock";
import {
  createConnection,
  type ConnectionStatus,
  type SocketRequest,
} from "@/dashboard/connection";
import {
  createFeaturedChart,
  type CandleChartView,
  type CandleHistoryRequest,
} from "@/dashboard/featured-chart";
import { formatStats, type CoinStats } from "@/dashboard/format";
import {
  createGridOrder,
  defaultGridQuery,
  emptyGridMessage,
  matches,
  type GridQuery,
} from "@/dashboard/grid";
import type { CoinSymbol, Ticker, TrackedCoin } from "@/tracked-coins";

export {
  CANDLE_INTERVAL_NAMES,
  CANDLES_IN_24_HOURS,
  DEFAULT_CANDLE_INTERVAL,
  FEATURED_CANDLE_INTERVALS,
  isFeaturedCandleInterval,
  type CandleInterval,
  type FeaturedCandleInterval,
} from "@/dashboard/candle-interval";
export type { Clock } from "@/dashboard/clock";
export type { ConnectionStatus } from "@/dashboard/connection";
export type {
  CandleChartView,
  CandleHistoryRequest,
} from "@/dashboard/featured-chart";
export { selectFeaturedCoin } from "@/dashboard/featured-coin";
export {
  formatPrice,
  formatPriceWith,
  priceDecimals,
  type CoinStats,
} from "@/dashboard/format";
export {
  defaultGridQuery,
  matches,
  sameGridQuery,
  type GridQuery,
  type SortCriterion,
  type SortDirection,
} from "@/dashboard/grid";

/**
 * A Coin Card's data: `loading` until its first message arrives, `missing`
 * once it has waited too long, `present` as soon as data arrives.
 */
export type CardData =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "present"; stats: CoinStats };

export type CoinCardView = { coin: TrackedCoin; data: CardData };

/** The Featured Card: the Featured Coin, with the same live stats as a Coin Card. */
export type FeaturedCardView = CoinCardView & {
  /** When the Featured Coin was chosen: the evaluation time, epoch ms. */
  featuredSince: number;
  chart: CandleChartView;
};

export type DashboardView = {
  /** The Featured Card, or `null` when there is no Featured Coin. */
  featured: FeaturedCardView | null;
  /**
   * The Candle interval the visitor selected for the Featured Card's chart;
   * it is kept when the Featured Coin changes.
   */
  candleInterval: FeaturedCandleInterval;
  grid: {
    /**
     * The Coin Cards of every Tracked Coin except the Featured Coin that
     * match the visitor's query.
     */
    cards: readonly CoinCardView[];
    /** Why the grid is empty, e.g. "SOL is featured above"; else `null`. */
    emptyMessage: string | null;
  };
  /**
   * When the latest evaluation ran, epoch ms, e.g. to say when a red day
   * was checked; `null` when there is none.
   */
  evaluatedAt: number | null;
  /**
   * When the prices shown were current, epoch ms: the last live 24h stats,
   * else the evaluation's; `null` before any data.
   */
  pricesAsOf: number | null;
  connection: {
    status: ConnectionStatus;
    dimmed: boolean;
    /** Whether the first connection has been Connecting for too long. */
    stillConnecting: boolean;
  };
  /**
   * The market stream socket the transport should hold: while it is
   * `null`, none, until the next reconnect is due; a new `attempt` means
   * open a fresh socket in place of any other.
   */
  socket: SocketRequest;
  /**
   * The Binance streams the socket should carry, by their wire names: every
   * Tracked Coin's `@ticker` and the Featured Coin's `@kline_<interval>`.
   */
  streams: readonly StreamName[];
  /**
   * The Candle history to fetch from our server and hand back with
   * `candleHistoryLoaded`: for a chart that is loading, or fresh history to
   * fill a gap in the chart shown; `null` when the chart needs none.
   */
  candleHistoryRequest: CandleHistoryRequest | null;
};

/**
 * The server's evaluation of the market: the Featured Coin it chose with
 * `selectFeaturedCoin`, when, and the 24h stats it chose from. Plain
 * data, so it crosses from the server to the browser as is.
 */
export type Evaluation = {
  /** The Featured Coin's ticker, or `null` when no coin was up. */
  featured: Ticker | null;
  /** When the server evaluated, epoch ms. */
  evaluatedAt: number;
  /** The 24h stats of each Symbol; a Symbol that failed is absent. */
  stats: Partial<Record<CoinSymbol, Stats24h>>;
  /**
   * The Featured Coin's last 24 hours of 15m Candles, oldest first, the last
   * one still open; `null` when there is no Featured Coin or its Candle
   * history could not be loaded.
   */
  candles: readonly Candle[] | null;
};

/**
 * The dashboard model: all product logic, with no React, network or real
 * clock. Its methods don't rely on `this`, so they can be passed around.
 */
export type DashboardModel = {
  /** Feed one raw WebSocket message, in Binance's wire shape. */
  receive(raw: string): void;
  /**
   * Take a new server evaluation. Only a newer one replaces the current
   * Featured Coin; `null` (no evaluation) keeps it until there is one.
   */
  evaluate(evaluation: Evaluation | null): void;
  /** The socket the view asked for has opened. */
  socketOpened(): void;
  /**
   * The socket the view asked for has closed, errored or failed to open.
   * Reports after the first, until a new socket is asked for, are ignored.
   */
  socketClosed(): void;
  /** Apply the visitor's query to the grid, immediately. */
  setQuery(query: GridQuery): void;
  /**
   * Switch the Featured Card's Candle interval: the chart's Candle history
   * is replaced by the new interval's, and so is its live stream.
   */
  setCandleInterval(interval: FeaturedCandleInterval): void;
  /**
   * The Candle history asked for in `candleHistoryRequest` has arrived, or
   * failed (`null`). One no longer asked for is ignored. Fresh history to
   * fill a gap is merged with the live Candles; if it fails, the chart
   * stays as it is.
   */
  candleHistoryLoaded(
    request: CandleHistoryRequest,
    candles: readonly Candle[] | null,
  ): void;
  /**
   * Ask again for the Featured Card's Candle history after it could not be
   * loaded; nothing while the chart is shown or loading.
   */
  retryCandleHistory(): void;
  /**
   * Reconnect at once rather than wait out the backoff, e.g. when the
   * browser comes back online; nothing while a socket is held.
   */
  reconnectNow(): void;
  /** Let the model act on the passage of time, read from its clock. */
  tick(): void;
  /**
   * When the view will next change on its own, so the caller can `tick()`
   * then; `null` when nothing is due.
   */
  nextTickAt(): number | null;
  /** The current view model; the same object until the view changes. */
  view(): DashboardView;
  /** Be told whenever the view changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
};

/** How long a Coin Card waits for its first data before it is missing. */
const MISSING_AFTER_MS = 15_000;

export function createDashboardModel({
  coins,
  clock,
  evaluation = null,
  logUnreadable = () => {},
  query = defaultGridQuery,
  candleInterval = DEFAULT_CANDLE_INTERVAL,
}: {
  /** The Tracked Coins, in Default Order. */
  coins: readonly TrackedCoin[];
  clock: Clock;
  /** The server's evaluation, or `null` when there is none. */
  evaluation?: Evaluation | null;
  /** The visitor's query, e.g. from a shared URL. */
  query?: GridQuery;
  /** The visitor's Candle interval, e.g. from a shared URL. */
  candleInterval?: FeaturedCandleInterval;
  /** Told about each discarded message that could not be read. */
  logUnreadable?: (raw: string, reason: string) => void;
}): DashboardModel {
  const missingAt = clock.now() + MISSING_AFTER_MS;
  const statsStreams = coins.map((coin) => statsStream(coin.symbol));
  /** The latest 24h stats from the live @ticker stream, by Symbol. */
  const liveStats = new Map<CoinSymbol, Stats24h>();
  /** When the live @ticker stream last delivered 24h stats. */
  let liveStatsAt: number | null = null;
  /** The latest evaluation; its 24h stats snapshot stands in for live data. */
  let latest = evaluation;
  let waitedTooLong = false;
  const connection = createConnection(clock);
  const grid = createGridOrder({ coins, clock, query, statsOf });
  const chart = createFeaturedChart({
    interval: candleInterval,
    featuredCoin,
    evaluationCandles: () => latest?.candles ?? null,
  });
  chart.restart();
  let current = render();
  const listeners = new Set<() => void>();

  function changed() {
    current = render();
    for (const listener of listeners) listener();
  }

  function featuredCoin(): TrackedCoin | undefined {
    return coins.find((coin) => coin.ticker === latest?.featured);
  }

  /** A coin's latest 24h stats: live, else the evaluation's. */
  function statsOf(coin: TrackedCoin): Stats24h | undefined {
    return liveStats.get(coin.symbol) ?? latest?.stats[coin.symbol];
  }

  function cardView(coin: TrackedCoin): CoinCardView {
    const stats = statsOf(coin);
    const data: CardData = stats
      ? { state: "present", stats: formatStats(stats) }
      : { state: waitedTooLong ? "missing" : "loading" };
    return { coin, data };
  }

  function render(): DashboardView {
    const featured = featuredCoin();
    const query = grid.query();
    const cards = grid
      .coins()
      .filter((coin) => coin !== featured && matches(coin, query.search))
      .map(cardView);
    const status = connection.status();
    return {
      featured:
        latest && featured
          ? {
              ...cardView(featured),
              featuredSince: latest.evaluatedAt,
              chart: chart.view(),
            }
          : null,
      candleInterval: chart.interval(),
      grid: {
        cards,
        emptyMessage: emptyGridMessage(cards.length, featured, query),
      },
      evaluatedAt: latest?.evaluatedAt ?? null,
      pricesAsOf: liveStatsAt ?? latest?.evaluatedAt ?? null,
      connection: {
        status,
        dimmed: status !== "live",
        stillConnecting: connection.stillConnecting(),
      },
      socket: connection.socket(),
      streams: [
        ...statsStreams,
        ...(featured ? [candleStream(featured.symbol, chart.interval())] : []),
      ],
      candleHistoryRequest: chart.request(),
    };
  }

  return {
    receive(raw) {
      connection.heard();
      const message = readBinanceMessage(raw);
      switch (message.kind) {
        case "ignored":
          return;
        case "unreadable":
          logUnreadable(raw, message.reason);
          return;
        case "stats24h":
          liveStats.set(message.symbol, message.stats);
          liveStatsAt = clock.now();
          grid.noticeData();
          changed();
          return;
        case "candle":
          if (chart.receive(message.symbol, message.interval, message.candle)) {
            changed();
          }
      }
    },
    evaluate(evaluation) {
      if (!evaluation) return;
      if (latest && evaluation.evaluatedAt <= latest.evaluatedAt) return;
      const previous = featuredCoin();
      latest = evaluation;
      grid.noticeData();
      chart.evaluated(featuredCoin() === previous);
      changed();
    },
    socketOpened() {
      if (connection.opened()) changed();
    },
    socketClosed() {
      if (connection.closed()) changed();
    },
    setQuery(next) {
      if (grid.setQuery(next)) changed();
    },
    setCandleInterval(next) {
      if (chart.setInterval(next)) changed();
    },
    candleHistoryLoaded(request, candles) {
      if (chart.loaded(request, candles)) changed();
    },
    retryCandleHistory() {
      if (chart.retry()) changed();
    },
    reconnectNow() {
      if (connection.reconnectNow()) changed();
    },
    tick() {
      let viewChanged = false;
      if (!waitedTooLong && clock.now() >= missingAt) {
        waitedTooLong = true;
        viewChanged = true;
      }
      // Both run, whether or not the other changed anything.
      if (connection.tick()) viewChanged = true;
      if (grid.tick()) viewChanged = true;
      if (viewChanged) changed();
    },
    nextTickAt() {
      const due = [
        waitedTooLong ? null : missingAt,
        connection.nextTickAt(),
        grid.nextTickAt(),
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
