"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  createCoinPageModel,
  type CoinPageView,
  type Evaluation,
} from "@/coin-page/coin-page-model";
import {
  logUnreadable,
  systemClock,
  useMarketFeed,
} from "@/dashboard/use-market-feed";
import type { TrackedCoin } from "@/tracked-coins";

/**
 * Runs a Coin Page's model in the browser: feeds it the coin's own live
 * market stream, on a socket of its own that reconnects as the dashboard's
 * does, the re-requested evaluations and the passage of time, and
 * re-renders whenever its view changes.
 */
export function useLiveCoinPage(
  coin: TrackedCoin,
  binanceWsUrl: string,
  evaluation: Evaluation | null,
): CoinPageView {
  const [model] = useState(() =>
    createCoinPageModel({
      coin,
      clock: systemClock,
      evaluation,
      logUnreadable,
    }),
  );

  // A re-requested evaluation arrives as a new prop.
  useEffect(() => model.evaluate(evaluation), [model, evaluation]);

  useMarketFeed(model, binanceWsUrl);

  return useSyncExternalStore(model.subscribe, model.view, model.view);
}
