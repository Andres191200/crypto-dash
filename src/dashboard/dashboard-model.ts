import {
  readBinanceMessage,
  type Candle,
  type Stats24h,
} from "@/dashboard/binance-message";
import type { CoinSymbol, Ticker, TrackedCoin } from "@/tracked-coins";

/** The source of time for the dashboard model; injected so tests control it. */
export type Clock = { now(): number };

/** A Coin Card's stats, formatted for display. Prices are in USDT. */
export type CoinStats = {
  price: string;
  /** 24h Change, signed, with two decimals, e.g. `+3.21%`. */
  change: string;
  direction: "up" | "down" | "flat";
  high: string;
  low: string;
  /** 24h Volume in USDT, compact, e.g. `1.2B`. */
  volume: string;
};

/**
 * A Coin Card's data: `loading` until its first message arrives, `missing`
 * once it has waited too long, `present` as soon as data arrives.
 */
export type CardData =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "present"; stats: CoinStats };

export type CoinCardView = { coin: TrackedCoin; data: CardData };

/**
 * The Featured Card's Candle intervals, in Binance's notation; all are
 * native to Binance, which has no 10m.
 */
export const CANDLE_INTERVALS = ["5m", "15m", "30m", "1h"] as const;
export type CandleInterval = (typeof CANDLE_INTERVALS)[number];

/** The Candle interval the dashboard opens with, and the evaluation's. */
export const DEFAULT_CANDLE_INTERVAL: CandleInterval = "15m";

/** Each Candle interval's length, in ms. */
const CANDLE_INTERVAL_MS: Record<CandleInterval, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "30m": 30 * 60_000,
  "1h": 60 * 60_000,
};

/** The Candle chart always covers the last 24 hours. */
const CHART_WINDOW_MS = 24 * 60 * 60_000;

/**
 * How many Candles of each interval make the last 24 hours, which the
 * chart always covers: 288, 96, 48 and 24.
 */
export const CANDLES_IN_24_HOURS = Object.fromEntries(
  CANDLE_INTERVALS.map((interval) => [
    interval,
    CHART_WINDOW_MS / CANDLE_INTERVAL_MS[interval],
  ]),
) as Record<CandleInterval, number>;

/** Whether `value` is one of the Candle intervals, e.g. read from a URL. */
export function isCandleInterval(value: unknown): value is CandleInterval {
  return (CANDLE_INTERVALS as readonly unknown[]).includes(value);
}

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

/** The Featured Card: the Featured Coin, with the same live stats as a Coin Card. */
export type FeaturedCardView = CoinCardView & {
  /** When the Featured Coin was chosen: the evaluation time, epoch ms. */
  featuredSince: number;
  chart: CandleChartView;
};

/**
 * A Candle history the chart needs from our server, which serves (and
 * caches) it per coin and interval; the browser never asks Binance.
 */
export type CandleHistoryRequest = { coin: Ticker; interval: CandleInterval };

/**
 * Whether the dashboard is receiving live market data. Whenever it is not
 * Live, card data is dimmed so stale numbers never pass as live. The page
 * starts Connecting: it claims Live only once a socket has opened, and a
 * socket that fails before then is not a drop to recover from.
 */
export type ConnectionStatus =
  | "connecting"
  | "live"
  | "reconnecting"
  | "disconnected";

export type DashboardView = {
  /** The Featured Card, or `null` when there is no Featured Coin. */
  featured: FeaturedCardView | null;
  /**
   * The Candle interval the visitor selected for the Featured Card's chart;
   * it is kept when the Featured Coin changes.
   */
  candleInterval: CandleInterval;
  grid: {
    /**
     * The Coin Cards of every Tracked Coin except the Featured Coin that
     * match the visitor's query.
     */
    cards: readonly CoinCardView[];
    /** Why the grid is empty, e.g. "SOL is featured above"; else `null`. */
    emptyMessage: string | null;
  };
  connection: { status: ConnectionStatus; dimmed: boolean };
  /**
   * The market stream socket the transport should hold: while it is
   * `null`, none, until the next reconnect is due; a new `attempt` means
   * open a fresh socket in place of any other.
   */
  socket: { attempt: number } | null;
  /**
   * The Binance streams the socket should carry, by their wire names: every
   * Tracked Coin's `@ticker` and the Featured Coin's `@kline_<interval>`.
   */
  streams: readonly string[];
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

/** What the grid can be sorted by, besides Default Order. */
export type SortCriterion = "change" | "name" | "volume";

/** A sort direction; ascending Name is A–Z. */
export type SortDirection = "asc" | "desc";

/**
 * The visitor's query on the grid, as it lives in the URL. It never affects
 * the Featured Card.
 */
export type GridQuery = {
  /** Text to find, case-insensitive, anywhere in a coin's ticker or name. */
  search: string;
} & (
  | { sort: "default"; direction: null }
  | { sort: SortCriterion; direction: SortDirection }
);

/** No query: every Coin Card, in Default Order. */
export const defaultGridQuery: GridQuery = {
  search: "",
  sort: "default",
  direction: null,
};

/** Whether two queries ask for the same grid. */
export function sameGridQuery(a: GridQuery, b: GridQuery): boolean {
  return (Object.keys(a) as (keyof GridQuery)[]).every(
    (key) => a[key] === b[key],
  );
}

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
  setCandleInterval(interval: CandleInterval): void;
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

/** The Candles of the 24 hours up to the last one. */
function lastDay(candles: readonly Candle[]): Candle[] {
  const windowStart = (candles.at(-1)?.openTime ?? 0) - CHART_WINDOW_MS;
  return candles.filter((candle) => candle.openTime > windowStart);
}

/**
 * A Candle history merged with the chart's Candles: the history's, except
 * from its last Candle on, where the chart's (live) Candles win, so newer
 * ones are kept and the current one stays as the stream last told it.
 */
function mergeCandles(
  history: readonly Candle[],
  shown: readonly Candle[],
): Candle[] {
  const from = history.at(-1)?.openTime ?? -Infinity;
  const byOpenTime = new Map(history.map((c) => [c.openTime, c]));
  for (const candle of shown) {
    if (candle.openTime >= from) byOpenTime.set(candle.openTime, candle);
  }
  return lastDay(
    [...byOpenTime.values()].toSorted((a, b) => a.openTime - b.openTime),
  );
}

/** Whether some Candles are missing between the first and the last. */
function hasGap(candles: readonly Candle[], intervalMs: number): boolean {
  return candles.some(
    (candle, i) => i > 0 && candle.openTime - candles[i - 1].openTime > intervalMs,
  );
}

/** How long a Coin Card waits for its first data before it is missing. */
const MISSING_AFTER_MS = 15_000;
/** Reconnect backoff: 1 s, 2 s, 4 s and so on, capped at 30 s. */
const FIRST_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;
/**
 * Reconnecting gives way to Disconnected after 30 s or 5 sockets that failed
 * to open, whichever comes first; retries then run every 30 s.
 */
const DISCONNECTED_AFTER_MS = 30_000;
const DISCONNECTED_AFTER_ATTEMPTS = 5;
/**
 * `@ticker` pushes every second, so a socket silent this long has stalled,
 * even if it is still open.
 */
const STALLED_AFTER_MS = 10_000;
/**
 * Sorted by a live value, the grid re-sorts on its own at most this often
 * and holds its order in between, so cards don't jump while being read.
 */
const RESORT_EVERY_MS = 60_000;
/**
 * Sorted by a live value while some coins had no data yet, e.g. a shared
 * link opened without an evaluation, the grid re-sorts this soon after
 * they first get data, as @ticker brings it within about a second.
 */
const SETTLE_AFTER_MS = 1_000;

export function createDashboardModel({
  coins,
  clock,
  evaluation = null,
  logUnreadable = () => {},
  query: initialQuery = defaultGridQuery,
  candleInterval: initialInterval = DEFAULT_CANDLE_INTERVAL,
}: {
  /** The Tracked Coins, in Default Order. */
  coins: readonly TrackedCoin[];
  clock: Clock;
  /** The server's evaluation, or `null` when there is none. */
  evaluation?: Evaluation | null;
  /** The visitor's query, e.g. from a shared URL. */
  query?: GridQuery;
  /** The visitor's Candle interval, e.g. from a shared URL. */
  candleInterval?: CandleInterval;
  /** Told about each discarded message that could not be read. */
  logUnreadable?: (raw: string, reason: string) => void;
}): DashboardModel {
  const missingAt = clock.now() + MISSING_AFTER_MS;
  const trackedSymbols = new Set<string>(coins.map((coin) => coin.symbol));
  const tickerStreams = coins.map(
    (coin) => `${coin.symbol.toLowerCase()}@ticker`,
  );
  /** The latest 24h stats from the live @ticker stream, by Symbol. */
  const liveStats = new Map<string, Stats24h>();
  /** The latest evaluation; its 24h stats snapshot stands in for live data. */
  let latest = evaluation;
  let candleInterval = initialInterval;
  /**
   * The Featured Coin's Candles at the selected interval: a Candle history
   * merged with the live stream.
   */
  let chart: CandleChartView = { state: "unavailable" };
  let candleHistoryRequest: CandleHistoryRequest | null = null;
  /**
   * Whether `candleHistoryRequest` is to fill a gap in a chart that is
   * shown, rather than to replace a chart that is loading.
   */
  let backfilling = false;
  let waitedTooLong = false;
  let status: ConnectionStatus = "connecting";
  let attempt = 1;
  let socket: DashboardView["socket"] = { attempt };
  /** Whether the current socket has opened. */
  let socketOpen = false;
  /**
   * When the feed dropped, or the page started connecting, while it is not
   * Live.
   */
  let droppedAt = clock.now();
  /** Reconnect attempts made since the feed dropped or the page loaded. */
  let retries = 0;
  /** Sockets that failed to open since the feed dropped or the page loaded. */
  let failedAttempts = 0;
  /** When the next reconnect is due, while there is no socket. */
  let reconnectAt: number | null = null;
  /**
   * When the socket last showed life: when it was asked for, opened or
   * delivered a message. Silence for too long means the feed has stalled.
   */
  let lastHeardAt = clock.now();
  let query = initialQuery;
  /**
   * Every Tracked Coin in the grid's current order, held between sorts;
   * the Featured Coin keeps its place, for when it returns to the grid.
   */
  let order = sorted(coins);
  /** When `order` was last sorted. */
  let sortedAt = clock.now();
  /**
   * The coins that had no value to sort by when `order` was sorted by a
   * live criterion, and so went last.
   */
  let sortedWithoutData = coinsWithoutSortValue();
  /**
   * Whether one of those has data now: the order is not settled, so it
   * re-sorts soon rather than holding for the full minute.
   */
  let unsettled = false;
  takeCandleHistory();
  let current = render();
  const listeners = new Set<() => void>();

  function changed() {
    current = render();
    for (const listener of listeners) listener();
  }

  /**
   * The socket closed, failed or stalled: let it go and schedule the next
   * reconnect.
   */
  function drop() {
    const now = clock.now();
    if (status === "live") {
      status = "reconnecting";
      droppedAt = now;
      retries = 0;
      failedAttempts = 0;
    }
    if (!socketOpen) failedAttempts++;
    socketOpen = false;
    socket = null;
    if (
      failedAttempts >= DISCONNECTED_AFTER_ATTEMPTS ||
      now >= droppedAt + DISCONNECTED_AFTER_MS
    ) {
      status = "disconnected";
    }
    reconnectAt =
      now +
      (status === "disconnected"
        ? MAX_BACKOFF_MS
        : Math.min(FIRST_BACKOFF_MS * 2 ** retries, MAX_BACKOFF_MS));
  }

  /**
   * Whether the page is still trying to get the feed going, before it gives
   * up and is Disconnected.
   */
  function stillTrying(): boolean {
    return status === "connecting" || status === "reconnecting";
  }

  function featuredCoin(): TrackedCoin | undefined {
    return coins.find((coin) => coin.ticker === latest?.featured);
  }

  /**
   * Gives the chart the Featured Coin's Candle history at the selected
   * interval: the evaluation's at the default interval, otherwise asked of
   * our server.
   */
  function takeCandleHistory() {
    const featured = featuredCoin();
    if (!latest || !featured) {
      chart = { state: "unavailable" };
      candleHistoryRequest = null;
    } else if (candleInterval === DEFAULT_CANDLE_INTERVAL) {
      chart = latest.candles
        ? { state: "present", candles: latest.candles }
        : { state: "unavailable" };
      candleHistoryRequest = null;
    } else {
      chart = { state: "loading" };
      candleHistoryRequest = {
        coin: featured.ticker,
        interval: candleInterval,
      };
      backfilling = false;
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
      candleHistoryRequest !== null ||
      !hasGap(chart.candles, CANDLE_INTERVAL_MS[candleInterval])
    ) {
      return;
    }
    candleHistoryRequest = { coin: featured.ticker, interval: candleInterval };
    backfilling = true;
  }

  function render(): DashboardView {
    const featured = featuredCoin();
    const cards = order
      .filter((coin) => coin !== featured && matches(coin, query))
      .map(cardView);
    return {
      featured:
        latest && featured
          ? {
              ...cardView(featured),
              featuredSince: latest.evaluatedAt,
              chart,
            }
          : null,
      candleInterval,
      grid: {
        cards,
        emptyMessage: emptyGridMessage(cards, featured),
      },
      connection: { status, dimmed: status !== "live" },
      socket,
      streams: [
        ...tickerStreams,
        ...(featured
          ? [`${featured.symbol.toLowerCase()}@kline_${candleInterval}`]
          : []),
      ],
      candleHistoryRequest,
    };
  }

  /** Sorts the grid afresh; returns whether its order changed. */
  function resort(): boolean {
    const next = sorted(coins);
    sortedAt = clock.now();
    sortedWithoutData = coinsWithoutSortValue();
    unsettled = false;
    if (next.every((coin, i) => coin === order[i])) return false;
    order = next;
    return true;
  }

  /** When the grid next re-sorts on its own; `null` if it never does. */
  function resortAt(): number | null {
    if (!sortsByLiveValue()) return null;
    return sortedAt + (unsettled ? SETTLE_AFTER_MS : RESORT_EVERY_MS);
  }

  function sortsByLiveValue(): boolean {
    return query.sort === "change" || query.sort === "volume";
  }

  /** The coins with no value yet for a live sort to sort by. */
  function coinsWithoutSortValue(): TrackedCoin[] {
    return sortsByLiveValue() ? coins.filter((coin) => !statsOf(coin)) : [];
  }

  /** Coins that went last for lack of data have it now: settle soon. */
  function noticeFirstData() {
    if (sortedWithoutData.some((coin) => statsOf(coin))) unsettled = true;
  }

  /**
   * The coins in the order of the visitor's sort. Ties keep Default Order,
   * and coins with no data to sort by yet go last.
   */
  function sorted(unsorted: readonly TrackedCoin[]): TrackedCoin[] {
    if (query.sort === "default") return [...unsorted];
    const { sort, direction } = query;
    const sign = direction === "asc" ? 1 : -1;
    const value = (coin: TrackedCoin): number | undefined => {
      const stats = statsOf(coin);
      return sort === "change" ? stats?.changePercent : stats?.quoteVolume;
    };
    // `sort` is stable, so ties keep the order they came in.
    return [...unsorted].sort((a, b) => {
      if (sort === "name") return sign * a.name.localeCompare(b.name, "en");
      const [x, y] = [value(a), value(b)];
      if (x === undefined || y === undefined) {
        return Number(x === undefined) - Number(y === undefined);
      }
      return sign * (x - y);
    });
  }

  /** A coin's latest 24h stats: live, else the evaluation's. */
  function statsOf(coin: TrackedCoin): Stats24h | undefined {
    return liveStats.get(coin.symbol) ?? latest?.stats[coin.symbol];
  }

  /**
   * Explains an empty grid, so a search that found only the Featured Coin
   * never reads as the coin not existing.
   */
  function emptyGridMessage(
    cards: readonly CoinCardView[],
    featuredCoin: TrackedCoin | undefined,
  ): string | null {
    if (cards.length > 0) return null;
    if (featuredCoin && matches(featuredCoin, query)) {
      return `${featuredCoin.ticker} is featured above`;
    }
    return "No coins match";
  }

  function cardView(coin: TrackedCoin): CoinCardView {
    const stats = statsOf(coin);
    const data: CardData = stats
      ? { state: "present", stats: formatStats(stats) }
      : { state: waitedTooLong ? "missing" : "loading" };
    return { coin, data };
  }

  return {
    receive(raw) {
      lastHeardAt = clock.now();
      const message = readBinanceMessage(raw);
      switch (message.kind) {
        case "ignored":
          return;
        case "unreadable":
          logUnreadable(raw, message.reason);
          return;
        case "stats24h":
          if (!trackedSymbols.has(message.symbol)) {
            logUnreadable(raw, `${message.symbol} is not a Tracked Coin`);
            return;
          }
          liveStats.set(message.symbol, message.stats);
          noticeFirstData();
          changed();
          return;
        case "candle": {
          // Only the Featured Coin's chart takes live Candles, and only one
          // it has a history for. A message from a subscription being
          // switched away from may still arrive.
          if (
            chart.state !== "present" ||
            message.symbol !== featuredCoin()?.symbol ||
            message.interval !== candleInterval
          ) {
            return;
          }
          const { candles } = chart;
          const { candle } = message;
          const lastOpen = candles.at(-1)?.openTime ?? -Infinity;
          if (candle.openTime === lastOpen) {
            chart = {
              state: "present",
              candles: [...candles.slice(0, -1), candle],
            };
          } else if (candle.openTime > lastOpen) {
            chart = {
              state: "present",
              candles: lastDay([...candles, candle]),
            };
            // Candles missed in between, e.g. while the socket was down or
            // since the history was fetched, are asked for once per new
            // Candle.
            backfillGaps();
          } else {
            return;
          }
          changed();
        }
      }
    },
    evaluate(evaluation) {
      if (!evaluation) return;
      if (latest && evaluation.evaluatedAt <= latest.evaluatedAt) return;
      const previous = featuredCoin();
      latest = evaluation;
      noticeFirstData();
      const sameCoin = featuredCoin() === previous;
      if (sameCoin && chart.state === "present") {
        // The chart the Featured Coin already has stays, live Candles and
        // all; the evaluation's history, at the default interval only, is
        // merged into it, and may still leave a gap to fill.
        if (candleInterval === DEFAULT_CANDLE_INTERVAL && evaluation.candles) {
          chart = {
            state: "present",
            candles: mergeCandles(evaluation.candles, chart.candles),
          };
          backfillGaps();
        }
      } else if (
        candleInterval === DEFAULT_CANDLE_INTERVAL ||
        !sameCoin ||
        chart.state === "unavailable"
      ) {
        // A new coin, or one whose chart was unavailable, starts afresh.
        takeCandleHistory();
      }
      changed();
    },
    socketOpened() {
      if (socket === null) return;
      socketOpen = true;
      lastHeardAt = clock.now();
      status = "live";
      changed();
    },
    socketClosed() {
      if (socket === null) return;
      drop();
      changed();
    },
    setQuery(next) {
      if (sameGridQuery(query, next)) return;
      query = next;
      resort();
      changed();
    },
    setCandleInterval(next) {
      if (next === candleInterval) return;
      candleInterval = next;
      takeCandleHistory();
      changed();
    },
    candleHistoryLoaded(request, candles) {
      if (
        request.coin !== candleHistoryRequest?.coin ||
        request.interval !== candleHistoryRequest.interval
      ) {
        return;
      }
      candleHistoryRequest = null;
      if (backfilling) {
        // A failed backfill leaves the chart as it is; the next new Candle
        // asks again.
        if (candles && chart.state === "present") {
          chart = {
            state: "present",
            candles: mergeCandles(candles, chart.candles),
          };
        }
      } else {
        chart = candles
          ? { state: "present", candles }
          : { state: "unavailable" };
      }
      changed();
    },
    tick() {
      const now = clock.now();
      let viewChanged = false;
      if (!waitedTooLong && now >= missingAt) {
        waitedTooLong = true;
        viewChanged = true;
      }
      if (socket !== null && now >= lastHeardAt + STALLED_AFTER_MS) {
        drop();
        viewChanged = true;
      }
      if (reconnectAt !== null && now >= reconnectAt) {
        reconnectAt = null;
        retries++;
        socket = { attempt: ++attempt };
        lastHeardAt = now;
        viewChanged = true;
      }
      if (stillTrying() && now >= droppedAt + DISCONNECTED_AFTER_MS) {
        status = "disconnected";
        viewChanged = true;
      }
      const resortDue = resortAt();
      if (resortDue !== null && now >= resortDue && resort()) {
        viewChanged = true;
      }
      if (viewChanged) changed();
    },
    nextTickAt() {
      const due = [
        waitedTooLong ? null : missingAt,
        socket === null ? null : lastHeardAt + STALLED_AFTER_MS,
        reconnectAt,
        stillTrying() ? droppedAt + DISCONNECTED_AFTER_MS : null,
        resortAt(),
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

/** Whether a coin matches the search, by ticker or name. */
function matches(coin: TrackedCoin, { search }: GridQuery): boolean {
  const text = search.toLowerCase();
  return (
    coin.ticker.toLowerCase().includes(text) ||
    coin.name.toLowerCase().includes(text)
  );
}

/**
 * Featured Coin selection: the Tracked Coin with the highest 24h Change
 * strictly above 0. The server evaluates with this same function.
 */
export function selectFeaturedCoin(
  coins: readonly TrackedCoin[],
  stats: Partial<Record<CoinSymbol, Stats24h>>,
): TrackedCoin | null {
  let featured: TrackedCoin | null = null;
  let highest = 0;
  for (const coin of coins) {
    const change = stats[coin.symbol]?.changePercent;
    if (change !== undefined && change > highest) {
      featured = coin;
      highest = change;
    }
  }
  return featured;
}

function formatStats(stats: Stats24h): CoinStats {
  return {
    price: formatPrice(stats.lastPrice),
    ...formatChange(stats.changePercent),
    high: formatPrice(stats.high),
    low: formatPrice(stats.low),
    volume: new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(stats.quoteVolume),
  };
}

/** 24h Change, signed, with two decimals; what rounds to zero is flat. */
function formatChange(
  percent: number,
): Pick<CoinStats, "change" | "direction"> {
  const rounded = Number(percent.toFixed(2));
  if (rounded === 0) return { change: "0.00%", direction: "flat" };
  return rounded > 0
    ? { change: `+${rounded.toFixed(2)}%`, direction: "up" }
    : { change: `${rounded.toFixed(2)}%`, direction: "down" };
}

/**
 * A price in USDT with precision that adapts to its magnitude: at least four
 * significant digits, never fewer than two decimals nor more than Binance's
 * eight. The decimals are fixed for a magnitude, so a live price doesn't
 * change width as its trailing digits tick.
 */
export function formatPrice(price: number): string {
  const decimals = priceDecimals(price);
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(price);
}

/** How many decimals a price of this magnitude is shown with. */
export function priceDecimals(price: number): number {
  const magnitude = price > 0 ? Math.floor(Math.log10(price)) : 0;
  return Math.min(8, Math.max(2, 3 - magnitude));
}
