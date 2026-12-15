"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  createDashboardModel,
  type CandleHistoryRequest,
  type DashboardModel,
  type DashboardView,
  type Evaluation,
  type FeaturedCandleInterval,
  type GridQuery,
} from "@/dashboard/dashboard-model";
import { useCandleHistory } from "@/dashboard/use-candle-history";
import {
  logUnreadable,
  systemClock,
  useMarketFeed,
} from "@/dashboard/use-market-feed";
import { trackedCoins } from "@/tracked-coins";

/** How a new evaluation reaches the model. */
export type ApplyEvaluation = (
  model: DashboardModel,
  evaluation: Evaluation | null,
) => void;

const evaluateAtOnce: ApplyEvaluation = (model, evaluation) =>
  model.evaluate(evaluation);

/**
 * Runs the dashboard model in the browser: feeds it the live market stream,
 * the Candle histories it asks our server for, the passage of time and the
 * visitor's query and Candle interval, and re-renders whenever its view
 * changes. A re-requested evaluation is handed over with `applyEvaluation`,
 * so the UI can animate the change; by default it applies at once. When the
 * browser comes back online, a pending reconnect happens at once.
 *
 * Returns the view, and `retryCandleHistory` for a chart that could not be
 * loaded.
 */
export function useLiveDashboard(
  binanceWsUrl: string,
  evaluation: Evaluation | null,
  query: GridQuery,
  candleInterval: FeaturedCandleInterval,
  applyEvaluation: ApplyEvaluation = evaluateAtOnce,
): { view: DashboardView; retryCandleHistory: () => void } {
  const [model] = useState(() =>
    createDashboardModel({
      coins: trackedCoins,
      clock: systemClock,
      evaluation,
      logUnreadable,
      query,
      candleInterval,
    }),
  );

  // A re-requested evaluation arrives as a new prop.
  useEffect(
    () => applyEvaluation(model, evaluation),
    [model, evaluation, applyEvaluation],
  );

  useEffect(() => model.setQuery(query), [model, query]);

  useEffect(
    () => model.setCandleInterval(candleInterval),
    [model, candleInterval],
  );

  useCandleHistory(model, candleHistoryUrl);

  useMarketFeed(model, binanceWsUrl);

  const view = useSyncExternalStore(model.subscribe, model.view, model.view);
  return { view, retryCandleHistory: model.retryCandleHistory };
}

/**
 * Where our server serves the Featured Card's Candle history: its last 24
 * hours at the selected interval.
 */
function candleHistoryUrl({ coin, interval }: CandleHistoryRequest): string {
  return `/api/candles?coin=${coin}&interval=${interval}`;
}
