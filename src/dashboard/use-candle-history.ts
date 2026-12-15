"use client";

import { useEffect } from "react";
import type { Candle } from "@/dashboard/binance-message";

/**
 * How long a Candle history may take to arrive from our server before the
 * chart gives up on it and shows it unavailable, rather than loading for
 * ever.
 */
const CANDLE_HISTORY_TIMEOUT_MS = 15_000;

/**
 * What a page's model offers the Candle history fetcher: the history it
 * asks for, and where to hand it back. Both the dashboard model and the
 * Coin Page model have this shape, each with its own kind of request.
 */
export type CandleHistoryModel<Request> = {
  view(): { candleHistoryRequest: Request | null };
  candleHistoryLoaded(
    request: Request,
    candles: readonly Candle[] | null,
  ): void;
  subscribe(listener: () => void): () => void;
};

/**
 * Fetches the Candle history a model asks for from our server, at the
 * address `url` gives for the request, and hands it back; a request the
 * model no longer asks for is abandoned. The browser never asks Binance.
 * `url` should be a stable function, e.g. one declared at module level.
 */
export function useCandleHistory<Request>(
  model: CandleHistoryModel<Request>,
  url: (request: Request) => string,
) {
  useEffect(() => {
    let fetching: { request: Request; controller: AbortController } | null =
      null;
    const follow = () => {
      const wanted = model.view().candleHistoryRequest;
      if (fetching?.request === wanted) return;
      fetching?.controller.abort();
      fetching = wanted && { request: wanted, controller: new AbortController() };
      if (!fetching) return;
      const { request, controller } = fetching;
      fetchCandleHistory(url(request), controller.signal).then(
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
  }, [model, url]);
}

/**
 * A Candle history from our server, which caches it; rejects when it is
 * unavailable or takes too long.
 */
async function fetchCandleHistory(
  url: string,
  signal: AbortSignal,
): Promise<Candle[]> {
  const response = await fetch(url, {
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(CANDLE_HISTORY_TIMEOUT_MS),
    ]),
  });
  if (!response.ok) {
    throw new Error(`The Candle history failed: ${response.status}`);
  }
  const candles: unknown = await response.json();
  if (!Array.isArray(candles) || candles.length === 0) {
    throw new Error("The Candle history is not a list of Candles");
  }
  return candles as Candle[];
}
