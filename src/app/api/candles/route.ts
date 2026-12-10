import type { NextRequest } from "next/server";
import { isCandleInterval } from "@/dashboard/dashboard-model";
import { loadCandleHistory } from "@/server/evaluation";
import { trackedCoins } from "@/tracked-coins";

/**
 * A Tracked Coin's last 24 hours of Candles at a Candle interval, e.g.
 * `/api/candles?coin=SOL&interval=5m`, as JSON `Candle[]`, oldest first.
 * The browser asks here for any interval the evaluation didn't bring; only
 * our server talks to Binance REST, and it caches each coin and interval.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const coin = trackedCoins.find(({ ticker }) => ticker === params.get("coin"));
  const interval = params.get("interval");
  if (!coin || !isCandleInterval(interval)) {
    return Response.json(
      { error: "Expected a Tracked Coin's ticker and a Candle interval" },
      { status: 400 },
    );
  }
  const candles = await loadCandleHistory(coin.symbol, interval);
  if (!candles) {
    return Response.json(
      { error: "The Candle history is unavailable" },
      { status: 502 },
    );
  }
  return Response.json(candles);
}
