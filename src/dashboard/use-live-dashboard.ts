"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Candle } from "@/dashboard/binance-message";
import {
  createDashboardModel,
  type CandleHistoryRequest,
  type CandleInterval,
  type Clock,
  type DashboardModel,
  type DashboardView,
  type Evaluation,
  type GridQuery,
} from "@/dashboard/dashboard-model";
import { openMarketStream, type MarketStream } from "@/dashboard/market-stream";
import { trackedCoins } from "@/tracked-coins";

const systemClock: Clock = { now: () => Date.now() };

/** How a new evaluation reaches the model. */
export type ApplyEvaluation = (
  model: DashboardModel,
  evaluation: Evaluation | null,
) => void;

const evaluateAtOnce: ApplyEvaluation = (model, evaluation) =>
  model.evaluate(evaluation);

function logUnreadable(raw: string, reason: string) {
  if (process.env.NODE_ENV === "development") {
    console.warn(`Discarded an unreadable Binance message (${reason}):`, raw);
  }
}

/**
 * Runs the dashboard model in the browser: feeds it the live market stream,
 * the Candle histories it asks our server for, the passage of time and the
 * visitor's query and Candle interval, and re-renders whenever its view
 * changes. A re-requested evaluation is handed over with `applyEvaluation`,
 * so the UI can animate the change; by default it applies at once.
 */
export function useLiveDashboard(
  binanceWsUrl: string,
  evaluation: Evaluation | null,
  query: GridQuery,
  candleInterval: CandleInterval,
  applyEvaluation: ApplyEvaluation = evaluateAtOnce,
): DashboardView {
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

  // Hold the socket the model asks for: a fresh one for each new attempt,
  // none while a reconnect is pending. When the streams change, such as on
  // a new Featured Coin, the same socket switches its subscriptions.
  useEffect(() => {
    let held: { attempt: number; streams: string; stream: MarketStream } | null =
      null;
    const follow = () => {
      const { socket: wanted, streams } = model.view();
      if (held && held.attempt === wanted?.attempt) {
        const key = streams.join("/");
        if (held.streams !== key) {
          held.streams = key;
          held.stream.setStreams(streams);
        }
        return;
      }
      held?.stream.close();
      held = wanted && {
        attempt: wanted.attempt,
        streams: streams.join("/"),
        stream: openMarketStream({
          baseUrl: binanceWsUrl,
          streams,
          onMessage: model.receive,
          onOpen: model.socketOpened,
          onClose: model.socketClosed,
        }),
      };
    };
    follow();
    const unsubscribe = model.subscribe(follow);
    return () => {
      unsubscribe();
      held?.stream.close();
    };
  }, [model, binanceWsUrl]);

  // Tick the model whenever it says its view is next due to change.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let scheduledFor: number | null = null;
    const schedule = () => {
      const at = model.nextTickAt();
      if (at === scheduledFor) return;
      clearTimeout(timer);
      scheduledFor = at;
      if (at === null) return;
      timer = setTimeout(() => {
        scheduledFor = null;
        model.tick();
        schedule();
      }, at - systemClock.now());
    };
    schedule();
    const unsubscribe = model.subscribe(schedule);
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [model]);

  return useSyncExternalStore(model.subscribe, model.view, model.view);
}

/**
 * A Candle history from our server, which caches it per coin and interval;
 * the browser never asks Binance for one. Rejects when it is unavailable.
 */
async function fetchCandleHistory(
  { coin, interval }: CandleHistoryRequest,
  signal: AbortSignal,
): Promise<Candle[]> {
  const response = await fetch(
    `/api/candles?coin=${coin}&interval=${interval}`,
    { signal },
  );
  if (!response.ok) {
    throw new Error(`The Candle history failed: ${response.status}`);
  }
  const candles: unknown = await response.json();
  if (!Array.isArray(candles)) {
    throw new Error("The Candle history is not a list of Candles");
  }
  return candles as Candle[];
}
