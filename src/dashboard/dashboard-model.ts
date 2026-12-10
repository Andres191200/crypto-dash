import { readBinanceMessage, type Ticker24h } from "@/dashboard/binance-message";
import type { TrackedCoin } from "@/tracked-coins";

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

export type DashboardView = {
  grid: { cards: readonly CoinCardView[] };
};

/**
 * The dashboard model: all product logic, with no React, network or real
 * clock. Its methods don't rely on `this`, so they can be passed around.
 */
export type DashboardModel = {
  /** Feed one raw WebSocket message, in Binance's wire shape. */
  receive(raw: string): void;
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
  logUnreadable = () => {},
}: {
  /** The Tracked Coins, in Default Order. */
  coins: readonly TrackedCoin[];
  clock: Clock;
  /** Told about each discarded message that could not be read. */
  logUnreadable?: (raw: string, reason: string) => void;
}): DashboardModel {
  const missingAt = clock.now() + MISSING_AFTER_MS;
  const trackedSymbols = new Set<string>(coins.map((coin) => coin.symbol));
  const tickers = new Map<string, Ticker24h>();
  let waitedTooLong = false;
  let current = render();
  const listeners = new Set<() => void>();

  function changed() {
    current = render();
    for (const listener of listeners) listener();
  }

  function render(): DashboardView {
    return {
      grid: {
        cards: coins.map((coin) => {
          const ticker = tickers.get(coin.symbol);
          const data: CardData = ticker
            ? { state: "present", stats: formatStats(ticker) }
            : { state: waitedTooLong ? "missing" : "loading" };
          return { coin, data };
        }),
      },
    };
  }

  return {
    receive(raw) {
      const message = readBinanceMessage(raw);
      switch (message.kind) {
        case "ignored":
          return;
        case "unreadable":
          logUnreadable(raw, message.reason);
          return;
        case "ticker":
          if (!trackedSymbols.has(message.symbol)) {
            logUnreadable(raw, `${message.symbol} is not a Tracked Coin`);
            return;
          }
          tickers.set(message.symbol, message.ticker);
          changed();
      }
    },
    tick() {
      if (!waitedTooLong && clock.now() >= missingAt) {
        waitedTooLong = true;
        changed();
      }
    },
    nextTickAt() {
      return waitedTooLong ? null : missingAt;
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

function formatStats(ticker: Ticker24h): CoinStats {
  return {
    price: formatPrice(ticker.lastPrice),
    ...formatChange(ticker.changePercent),
    high: formatPrice(ticker.high),
    low: formatPrice(ticker.low),
    volume: new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(ticker.quoteVolume),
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
function formatPrice(price: number): string {
  const magnitude = price > 0 ? Math.floor(Math.log10(price)) : 0;
  const decimals = Math.min(8, Math.max(2, 3 - magnitude));
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(price);
}
