"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  createDashboardModel,
  type Clock,
  type DashboardView,
  type Evaluation,
  type GridQuery,
} from "@/dashboard/dashboard-model";
import { evaluateWithSwap } from "@/components/featured-swap";
import { openMarketStream, type MarketStream } from "@/dashboard/market-stream";
import { trackedCoins } from "@/tracked-coins";

const systemClock: Clock = { now: () => Date.now() };

function logUnreadable(raw: string, reason: string) {
  if (process.env.NODE_ENV === "development") {
    console.warn(`Discarded an unreadable Binance message (${reason}):`, raw);
  }
}

/**
 * Runs the dashboard model in the browser: feeds it the live market stream
 * and the passage of time and the visitor's query, and re-renders whenever
 * its view changes.
 */
export function useLiveDashboard(
  binanceWsUrl: string,
  evaluation: Evaluation | null,
  query: GridQuery,
): DashboardView {
  const [model] = useState(() =>
    createDashboardModel({
      coins: trackedCoins,
      clock: systemClock,
      evaluation,
      logUnreadable,
      query,
    }),
  );

  // A re-requested evaluation arrives as a new prop.
  useEffect(() => evaluateWithSwap(model, evaluation), [model, evaluation]);

  useEffect(() => model.setQuery(query), [model, query]);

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
