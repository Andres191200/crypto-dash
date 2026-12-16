import type { Stats24h } from "@/dashboard/binance-message";

/** A Coin Card's stats, formatted for display. Prices are in USDT. */
export type CoinStats = {
  price: string;
  /**
   * 24h Change, signed, with two decimals, e.g. `+3.21%` or `−1.08%`: a
   * typographic minus (U+2212), as wide as the plus, so the sign keeps
   * the value's width whichever way it moves.
   */
  change: string;
  direction: "up" | "down" | "flat";
  high: string;
  low: string;
  /**
   * 24h Volume in USDT, compact with one fixed decimal, e.g. `1.2B` or
   * `1.0B`, so its width holds when it crosses a round figure.
   */
  volume: string;
};

/** A coin's 24h stats as a Coin Card shows them. */
export function formatStats(stats: Stats24h): CoinStats {
  return {
    price: formatPrice(stats.lastPrice),
    ...formatChange(stats.changePercent),
    high: formatPrice(stats.high),
    low: formatPrice(stats.low),
    volume: new Intl.NumberFormat("en-US", {
      notation: "compact",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(stats.quoteVolume),
  };
}

/**
 * A change in percent, such as the 24h Change or a Chart Range's, signed
 * with "+" or a typographic minus "−" (U+2212), with two decimals; what
 * rounds to zero is flat.
 */
export function formatChange(
  percent: number,
): Pick<CoinStats, "change" | "direction"> {
  const rounded = Number(percent.toFixed(2));
  if (rounded === 0) return { change: "0.00%", direction: "flat" };
  return rounded > 0
    ? { change: `+${rounded.toFixed(2)}%`, direction: "up" }
    : { change: `\u2212${Math.abs(rounded).toFixed(2)}%`, direction: "down" };
}

/**
 * A price in USDT with precision that adapts to its magnitude: at least four
 * significant digits, never fewer than two decimals nor more than Binance's
 * eight. The decimals are fixed for a magnitude, so a live price doesn't
 * change width as its trailing digits tick.
 */
export function formatPrice(price: number): string {
  return formatPriceWith(price, priceDecimals(price));
}

/**
 * A price in USDT with a set number of decimals, e.g. every label of one
 * chart's price scale, which share the decimals of the coin's price.
 */
export function formatPriceWith(price: number, decimals: number): string {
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
