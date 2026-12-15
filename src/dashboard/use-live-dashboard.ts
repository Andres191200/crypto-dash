"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Candle } from "@/dashboard/binance-message";
import {
  createDashboardModel,
  type CandleHistoryRequest,
  type CandleInterval,
  type DashboardModel,
  type DashboardView,
  type Evaluation,
  type GridQuery,
} from "@/dashboard/dashboard-model";
import {
  logUnreadable,
  systemClock,
  useMarketFeed,
} from "@/dashboard/use-market-feed";
import { trackedCoins } from "@/tracked-coins";

/**
 * How long a Candle history may take to arrive from our server before the
 * chart gives up on it and shows it unavailable, rather than loading for
 * ever.
 */
const CANDLE_HISTORY_TIMEOUT_MS = 15_000;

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
  candleInterval: CandleInterval,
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

  // Fetch the Candle history the model asks for from our server; a request
  // it no longer asks for is abandoned.
  useEffect(() => {
    let fetching: {
      request: CandleHistoryRequest;
      controller: AbortController;
    } | null = null;
    const follow = () => {
      const wanted = model.view().candleHistoryRequest;
      if (fetching?.request === wanted) return;
      fetching?.controller.abort();
      fetching = wanted && { request: wanted, controller: new AbortController() };
      if (!fetching) return;
      const { request, controller } = fetching;
      fetchCandleHistory(request, controller.signal).then(
        (candles) => model.candleHistoryLoaded(request, candles),
        () => {
          if (!controller.signal.aborted) {
            model.candleHistoryLoaded(request, null);
          }
        },
      );
    };
    follow();
    const unsubscribe = model.subscribe(follow);
    return () => {
      unsubscribe();
      fetching?.controller.abort();
    };
  }, [model]);

  useMarketFeed(model, binanceWsUrl);

  const view = useSyncExternalStore(model.subscribe, model.view, model.view);
  return { view, retryCandleHistory: model.retryCandleHistory };
}

/**
 * A Candle history from our server, which caches it per coin and interval;
 * the browser never asks Binance for one. Rejects when it is unavailable or
 * takes too long.
 */
async function fetchCandleHistory(
  { coin, interval }: CandleHistoryRequest,
  signal: AbortSignal,
): Promise<Candle[]> {
  const response = await fetch(
    `/api/candles?coin=${coin}&interval=${interval}`,
    {
      signal: AbortSignal.any([
        signal,
        AbortSignal.timeout(CANDLE_HISTORY_TIMEOUT_MS),
      ]),
    },
  );
  if (!response.ok) {
    throw new Error(`The Candle history failed: ${response.status}`);
  }
  const candles: unknown = await response.json();
  if (!Array.isArray(candles) || candles.length === 0) {
    throw new Error("The Candle history is not a list of Candles");
  }
  return candles as Candle[];
}
