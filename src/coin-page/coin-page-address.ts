import { writeChartRange, type ChartRange } from "@/coin-page/chart-range";
import { trackedCoins, type Ticker, type TrackedCoin } from "@/tracked-coins";

/** A Coin Page's canonical address, e.g. `/coins/sol`. */
export function coinPagePath(ticker: Ticker): `/coins/${string}` {
  return `/coins/${ticker.toLowerCase()}`;
}

/**
 * A Coin Page's address at a Chart Range, e.g. `/coins/eth?range=7d`, so
 * moving between coins keeps the visitor's Chart Range.
 */
export function coinPageHref(ticker: Ticker, range: ChartRange): string {
  const params = new URLSearchParams();
  writeChartRange(params, range);
  const query = params.toString();
  return query ? `${coinPagePath(ticker)}?${query}` : coinPagePath(ticker);
}

/**
 * What the ticker in a Coin Page's address names: a Tracked Coin, at its
 * canonical lowercase address or at another spelling of it (`SOL`, `Sol`)
 * to redirect from; or no Tracked Coin at all.
 */
export type CoinPageAddress =
  | { kind: "coin"; coin: TrackedCoin }
  | { kind: "redirect"; to: `/coins/${string}` }
  | { kind: "unknown" };

/** Reads the ticker of a Coin Page's address, e.g. `sol` from `/coins/sol`. */
export function readCoinPageAddress(ticker: string): CoinPageAddress {
  const coin = trackedCoins.find(
    (candidate) => candidate.ticker.toLowerCase() === ticker.toLowerCase(),
  );
  if (!coin) return { kind: "unknown" };
  const canonical = coinPagePath(coin.ticker);
  return canonical === `/coins/${ticker}`
    ? { kind: "coin", coin }
    : { kind: "redirect", to: canonical };
}
