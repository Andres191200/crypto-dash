"use client";

import { useEffect } from "react";
import type { StreamName } from "@/dashboard/binance-message";
import type { Clock } from "@/dashboard/clock";
import type { SocketRequest } from "@/dashboard/connection";
import { openMarketStream, type MarketStream } from "@/dashboard/market-stream";

/** The browser's clock, for a model running in the page. */
export const systemClock: Clock = { now: () => Date.now() };

/**
 * Where a model running in the page reports a discarded message that could
 * not be read: the console, in development only.
 */
export function logUnreadable(raw: string, reason: string) {
  if (process.env.NODE_ENV === "development") {
    console.warn(`Discarded an unreadable Binance message (${reason}):`, raw);
  }
}

/**
 * What a page's model offers the market feed: the socket and streams it
 * asks for, and the socket's lifecycle, its messages and the passage of
 * time to be told about. Both the dashboard model and the Coin Page model
 * have this shape.
 */
export type MarketFeedModel = {
  view(): { socket: SocketRequest; streams: readonly StreamName[] };
  receive(raw: string): void;
  socketOpened(): void;
  socketClosed(): void;
  reconnectNow(): void;
  tick(): void;
  nextTickAt(): number | null;
  subscribe(listener: () => void): () => void;
};

/**
 * Runs a model's market feed in the browser: holds the socket it asks for
 * and feeds it the messages, reconnects at once when the browser comes back
 * online, and ticks it whenever it says its view is next due to change.
 */
export function useMarketFeed(model: MarketFeedModel, binanceWsUrl: string) {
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

  // Back online: no need to wait out the backoff, up to 30 s.
  useEffect(() => {
    window.addEventListener("online", model.reconnectNow);
    return () => window.removeEventListener("online", model.reconnectNow);
  }, [model]);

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
}
