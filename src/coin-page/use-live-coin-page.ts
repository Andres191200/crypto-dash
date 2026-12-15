"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ChartRange } from "@/coin-page/chart-range";
import {
  createCoinPageModel,
  type Candle,
  type CandleHistoryRequest,
  type CoinPageView,
  type Evaluation,
} from "@/coin-page/coin-page-model";
import { useCandleHistory } from "@/dashboard/use-candle-history";
import {
  logUnreadable,
  systemClock,
  useMarketFeed,
} from "@/dashboard/use-market-feed";
import type { TrackedCoin } from "@/tracked-coins";

/**
 * Runs a Coin Page's model in the browser: feeds it the coin's own live
 * market stream, on a socket of its own that reconnects as the dashboard's
 * does, the re-requested evaluations, the visitor's Chart Range and the
 * Candle histories it asks our server for, and the passage of time, and
 * re-renders whenever its view changes.
 *
 * It starts from the Candle history the server loaded for `candleHistory`'s
 * Chart Range. Returns the view, and `retryCandleHistory` for a chart that
 * could not be loaded.
 */
export function useLiveCoinPage({
  coin,
  binanceWsUrl,
  evaluation,
  chartRange,
  candleHistory,
}: {
  coin: TrackedCoin;
  binanceWsUrl: string;
  evaluation: Evaluation | null;
  /** The visitor's Chart Range. */
  chartRange: ChartRange;
  /**
   * The Candle history the server loaded, and its Chart Range; `candles`
   * is `null` when it failed.
   */
  candleHistory: { range: ChartRange; candles: readonly Candle[] | null };
}): { view: CoinPageView; retryCandleHistory: () => void } {
  const [model] = useState(() =>
    createCoinPageModel({
      coin,
      clock: systemClock,
      evaluation,
      chartRange: candleHistory.range,
      candleHistory: candleHistory.candles,
      logUnreadable,
    }),
  );

  // A re-requested evaluation arrives as a new prop.
  useEffect(() => model.evaluate(evaluation), [model, evaluation]);

  useEffect(() => model.setChartRange(chartRange), [model, chartRange]);

  useCandleHistory(model, candleHistoryUrl);

  useMarketFeed(model, binanceWsUrl);

  const view = useSyncExternalStore(model.subscribe, model.view, model.view);
  return { view, retryCandleHistory: model.retryCandleHistory };
}

/** Where our server serves a coin's Candle history over a Chart Range. */
function candleHistoryUrl({ coin, range }: CandleHistoryRequest): string {
  return `/api/candles?coin=${coin}&range=${range}`;
}
