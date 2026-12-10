import type { CoinSymbol, TrackedCoin } from "@/tracked-coins";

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
  | { state: "present"; stats: CoinStats };

export type CoinCardView = { coin: TrackedCoin; data: CardData };

export type DashboardView = {
  grid: { cards: readonly CoinCardView[] };
};

export type DashboardModel = {
  /** Feed one raw WebSocket message, in Binance's wire shape. */
  receive(raw: string): void;
  /** The current view model. */
  view(): DashboardView;
};

/** The latest 24-hour ticker of one Symbol, as numbers. */
type Ticker24h = {
  lastPrice: number;
  changePercent: number;
  high: number;
  low: number;
  quoteVolume: number;
};

export function createDashboardModel({
  coins,
}: {
  coins: readonly TrackedCoin[];
  clock: Clock;
}): DashboardModel {
  const tickers = new Map<CoinSymbol, Ticker24h>();

  return {
    receive(raw) {
      const message = JSON.parse(raw);
      const data = message.data;
      tickers.set(data.s, {
        lastPrice: Number(data.c),
        changePercent: Number(data.P),
        high: Number(data.h),
        low: Number(data.l),
        quoteVolume: Number(data.q),
      });
    },
    view() {
      return {
        grid: {
          cards: coins.map((coin) => {
            const ticker = tickers.get(coin.symbol);
            const data: CardData = ticker
              ? { state: "present", stats: formatStats(ticker) }
              : { state: "loading" };
            return { coin, data };
          }),
        },
      };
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
