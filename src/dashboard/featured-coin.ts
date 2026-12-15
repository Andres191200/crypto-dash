import type { Candle, Stats24h } from "@/dashboard/binance-message";
import type { CoinSymbol, Ticker, TrackedCoin } from "@/tracked-coins";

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
 * Whether `next` should replace the `latest` evaluation a page holds: only
 * a newer one does, and `null` (no evaluation) keeps the latest until there
 * is one.
 */
export function isNewerEvaluation(
  next: Evaluation | null,
  latest: Evaluation | null,
): next is Evaluation {
  return next !== null && (!latest || next.evaluatedAt > latest.evaluatedAt);
}

/**
 * Featured Coin selection: the Tracked Coin with the highest 24h Change
 * strictly above 0; on a tie, the earlier in Default Order. The server
 * evaluates with this same function.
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
