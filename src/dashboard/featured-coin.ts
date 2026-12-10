import type { Stats24h } from "@/dashboard/binance-message";
import type { CoinSymbol, TrackedCoin } from "@/tracked-coins";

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
