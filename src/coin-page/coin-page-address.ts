import { writeChartRange, type ChartRange } from "@/coin-page/chart-range";
import { trackedCoins, type Ticker, type TrackedCoin } from "@/tracked-coins";

/**
 * Where every Coin Page's address starts, as in `/coins/sol`. The proxy's
 * matcher spells it out again, since Next.js needs a literal there.
 */
const COIN_PAGES = "/coins/";

/** A Coin Page's address, e.g. `/coins/sol`. */
type CoinPagePath = `${typeof COIN_PAGES}${string}`;

/** A Coin Page's canonical address, e.g. `/coins/sol`. */
export function coinPagePath(ticker: Ticker): CoinPagePath {
  return `${COIN_PAGES}${ticker.toLowerCase()}`;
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
  | { kind: "redirect"; to: CoinPagePath }
  | { kind: "unknown" };

/** Reads the ticker of a Coin Page's address, e.g. `sol` from `/coins/sol`. */
export function readCoinPageAddress(ticker: string): CoinPageAddress {
  const coin = trackedCoins.find(
    (candidate) => candidate.ticker.toLowerCase() === ticker.toLowerCase(),
  );
  if (!coin) return { kind: "unknown" };
  const canonical = coinPagePath(coin.ticker);
  return canonical === `${COIN_PAGES}${ticker}`
    ? { kind: "coin", coin }
    : { kind: "redirect", to: canonical };
}

/**
 * Reads a requested Coin Page's path, e.g. `/coins/sol`, whose ticker may
 * still be percent-encoded. One that is not valid percent-encoding, e.g.
 * `/coins/%E0`, names no Tracked Coin.
 */
export function readCoinPagePath(pathname: string): CoinPageAddress {
  let ticker: string;
  try {
    ticker = decodeURIComponent(pathname.slice(COIN_PAGES.length));
  } catch {
    return { kind: "unknown" };
  }
  return readCoinPageAddress(ticker);
}
