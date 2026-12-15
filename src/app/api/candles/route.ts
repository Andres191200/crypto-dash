import type { NextRequest } from "next/server";
import { CHART_RANGE_SPECS, isChartRange } from "@/coin-page/chart-range";
import {
  CANDLES_IN_24_HOURS,
  isFeaturedCandleInterval,
} from "@/dashboard/dashboard-model";
import {
  loadCandleHistory,
  type CandleHistoryLength,
} from "@/server/evaluation";
import { trackedCoins } from "@/tracked-coins";

/**
 * A Tracked Coin's Candle history as JSON `Candle[]`, oldest first: over a
 * Coin Page's Chart Range, e.g. `/api/candles?coin=SOL&range=7d`, or the
 * Featured Card's last 24 hours at a Candle interval, e.g.
 * `/api/candles?coin=SOL&interval=5m`. The browser asks here for any
 * history the page didn't bring; only our server talks to Binance REST, and
 * it caches each coin, interval and Candle count.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const coin = trackedCoins.find(({ ticker }) => ticker === params.get("coin"));
  const length = readHistoryLength(
    params.get("range"),
    params.get("interval"),
  );
  if (!coin || !length) {
    return Response.json(
      {
        error:
          "Expected a Tracked Coin's ticker and a Chart Range or interval",
      },
      { status: 400 },
    );
  }
  const candles = await loadCandleHistory(coin.symbol, length);
  if (!candles) {
    return Response.json(
      { error: "The Candle history is unavailable" },
      { status: 502 },
    );
  }
  return Response.json(candles);
}

/**
 * How much Candle history is asked for: a Chart Range's, or 24 hours at a
 * Candle interval.
 */
function readHistoryLength(
  range: string | null,
  interval: string | null,
): CandleHistoryLength | null {
  if (isChartRange(range)) return CHART_RANGE_SPECS[range];
  if (isFeaturedCandleInterval(interval)) {
    return { interval, candles: CANDLES_IN_24_HOURS[interval] };
  }
  return null;
}
