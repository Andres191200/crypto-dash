import { cacheLife, cacheTag } from "next/cache";
import { binanceRestUrl } from "@/config";
import {
  readCandlesResponse,
  readTicker24hResponse,
  type Candle,
  type Ticker24h,
} from "@/dashboard/binance-message";
import {
  CANDLES_IN_24_HOURS,
  DEFAULT_CANDLE_INTERVAL,
  selectFeaturedCoin,
  type CandleInterval,
  type Evaluation,
} from "@/dashboard/dashboard-model";
import { logEvent } from "@/server/log";
import { trackedCoins, type CoinSymbol } from "@/tracked-coins";

/** The cache tag of the shared evaluation, to drop it on demand. */
export const EVALUATION_CACHE_TAG = "evaluation";

/** The cache tag of every cached Candle history, to drop them on demand. */
export const CANDLE_HISTORY_CACHE_TAG = "candle-history";

/** Each Candle interval's length, in seconds. */
const INTERVAL_SECONDS: Record<CandleInterval, number> = {
  "5m": 5 * 60,
  "15m": 15 * 60,
  "30m": 30 * 60,
  "1h": 60 * 60,
};

/** How long one REST request to Binance may take. */
const REQUEST_TIMEOUT_MS = 5_000;

/**
 * The evaluation loader: the server's evaluation of the market, shared by
 * every visitor for 30 minutes. It never throws: with Binance unreachable
 * it returns `null`, "no evaluation"; when only the Featured Coin's Candle
 * history fails, the evaluation comes back with its chart unavailable.
 *
 * Call it only at request time; while prerendering at build it would call
 * Binance and bake the result into the page.
 */
export async function loadEvaluation(): Promise<Evaluation | null> {
  const restUrl = binanceRestUrl();
  try {
    return await cachedEvaluation(restUrl);
  } catch {
    // Only a complete evaluation is cached. Without one, show what can be
    // evaluated now; the next request tries Binance again.
    return (await evaluateMarket(restUrl)).evaluation;
  }
}

/**
 * A complete evaluation, cached. Throwing is the only way to keep a result
 * out of the cache, so an incomplete evaluation throws.
 */
async function cachedEvaluation(restUrl: string): Promise<Evaluation> {
  "use cache";
  cacheLife("evaluation");
  cacheTag(EVALUATION_CACHE_TAG);
  const { evaluation, complete } = await evaluateMarket(restUrl);
  if (!evaluation || !complete) {
    throw new Error("The evaluation is incomplete, so it is not cached");
  }
  return evaluation;
}

/**
 * Evaluates the market: fetches each Symbol's 24-hour ticker, one request
 * per Symbol, since Binance rejects a multi-Symbol request outright when any
 * one Symbol is invalid, selects the Featured Coin from those that
 * succeeded, and fetches its Candle history. A Symbol that fails is left
 * out and logged. It is complete only when nothing failed.
 */
async function evaluateMarket(
  restUrl: string,
): Promise<{ evaluation: Evaluation | null; complete: boolean }> {
  const results = await Promise.all(
    trackedCoins.map(async (coin) => ({
      symbol: coin.symbol,
      ticker: await fetchTicker24h(restUrl, coin.symbol),
    })),
  );
  const tickers: Partial<Record<CoinSymbol, Ticker24h>> = {};
  for (const { symbol, ticker } of results) {
    if (ticker) tickers[symbol] = ticker;
  }
  const succeeded = Object.keys(tickers).length;

  if (succeeded === 0) {
    logEvent("error", "binance_unreachable", {
      detail: "Every 24-hour ticker request failed; there is no evaluation",
    });
    return { evaluation: null, complete: false };
  }
  const featured = selectFeaturedCoin(trackedCoins, tickers);
  // The chart shows the move that made the coin featured.
  const candles = featured
    ? await fetchCandleHistory(restUrl, featured.symbol, DEFAULT_CANDLE_INTERVAL)
    : null;
  return {
    evaluation: {
      featured: featured?.ticker ?? null,
      evaluatedAt: Date.now(),
      tickers,
      candles,
    },
    complete:
      succeeded === trackedCoins.length && (!featured || candles !== null),
  };
}

/**
 * The Candle history loader: a Symbol's last 24 hours of Candles at a
 * Candle interval, for the browser, which never asks Binance itself. Each
 * coin and interval is cached and shared by every visitor for about one
 * Candle's length. It never throws: on failure it returns `null`, which is
 * not cached, so the next request tries Binance again.
 */
export async function loadCandleHistory(
  symbol: CoinSymbol,
  interval: CandleInterval,
): Promise<Candle[] | null> {
  try {
    return await cachedCandleHistory(binanceRestUrl(), symbol, interval);
  } catch {
    return null;
  }
}

/** A Candle history, cached; it throws on failure to stay out of the cache. */
async function cachedCandleHistory(
  restUrl: string,
  symbol: CoinSymbol,
  interval: CandleInterval,
): Promise<Candle[]> {
  "use cache";
  const seconds = INTERVAL_SECONDS[interval];
  cacheLife({ stale: 30, revalidate: seconds, expire: 2 * seconds });
  cacheTag(CANDLE_HISTORY_CACHE_TAG);
  const candles = await fetchCandleHistory(restUrl, symbol, interval);
  if (!candles) throw new Error("The Candle history failed, so it is not cached");
  return candles;
}

/**
 * A Symbol's last 24 hours of Candles at a Candle interval from Binance
 * REST, oldest first, the last one still open; `null` on failure.
 */
async function fetchCandleHistory(
  restUrl: string,
  symbol: CoinSymbol,
  name: CandleInterval,
): Promise<Candle[] | null> {
  const count = CANDLES_IN_24_HOURS[name];
  const url = `${restUrl.replace(/\/$/, "")}/api/v3/klines?symbol=${symbol}&interval=${name}&limit=${count}`;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      logEvent("error", "candle_history_failed", {
        symbol,
        interval: name,
        status: response.status,
        body: (await response.text()).slice(0, 200),
      });
      return null;
    }
    const candles = readCandlesResponse(await response.json());
    if (!candles) {
      logEvent("error", "candle_history_unreadable", { symbol, interval: name });
    }
    return candles;
  } catch (error) {
    logEvent("error", "candle_history_failed", {
      symbol,
      interval: name,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/** One Symbol's 24-hour ticker from Binance REST, or `null` on failure. */
async function fetchTicker24h(
  restUrl: string,
  symbol: CoinSymbol,
): Promise<Ticker24h | null> {
  const url = `${restUrl.replace(/\/$/, "")}/api/v3/ticker/24hr?symbol=${symbol}`;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      logEvent("error", "ticker_request_failed", {
        symbol,
        status: response.status,
        body: (await response.text()).slice(0, 200),
      });
      return null;
    }
    const ticker = readTicker24hResponse(await response.json());
    if (!ticker) {
      logEvent("error", "ticker_unreadable", { symbol });
    }
    return ticker;
  } catch (error) {
    logEvent("error", "ticker_request_failed", {
      symbol,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}
