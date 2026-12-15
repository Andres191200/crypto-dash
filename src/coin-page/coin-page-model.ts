/**
 * The Coin Page model: the deep module that holds one Coin Page's product
 * logic, and the seam it is tested through. A sibling of the dashboard
 * model, it reuses the dashboard's parts (Connection Status, message
 * reading, formatting) rather than repeating them; everything a caller
 * needs is exported from here.
 */
import {
  readBinanceMessage,
  statsStream,
  type Stats24h,
  type StreamName,
} from "@/dashboard/binance-message";
import type { Clock } from "@/dashboard/clock";
import { createConnection, type SocketRequest } from "@/dashboard/connection";
import type {
  CardData,
  DashboardView,
  Evaluation,
} from "@/dashboard/dashboard-model";
import { formatStats } from "@/dashboard/format";
import type { TrackedCoin } from "@/tracked-coins";

export type { Clock } from "@/dashboard/clock";
export type { CardData, Evaluation } from "@/dashboard/dashboard-model";

export type CoinPageView = {
  /** The Tracked Coin the page presents. */
  coin: TrackedCoin;
  /**
   * The coin's 24-hour stats, as its Coin Card shows them: `loading` until
   * its first data arrives, `missing` once it has waited too long, e.g. for
   * a delisted coin, `present` as soon as data arrives.
   */
  stats: CardData;
  /**
   * Whether the coin is the Featured Coin of the latest evaluation, and
   * since when (the evaluation time, epoch ms); `null` when it is not.
   */
  featured: { since: number } | null;
  /**
   * When the prices shown were current, epoch ms: the last live 24h stats,
   * else the evaluation's; `null` before any data.
   */
  pricesAsOf: number | null;
  /** The Connection Status, exactly as the dashboard has it. */
  connection: DashboardView["connection"];
  /**
   * The market stream socket the transport should hold: while it is
   * `null`, none, until the next reconnect is due; a new `attempt` means
   * open a fresh socket in place of any other.
   */
  socket: SocketRequest;
  /** The Binance streams the socket should carry: the coin's `@ticker`. */
  streams: readonly StreamName[];
};

/**
 * The Coin Page model: all of one Coin Page's product logic, with no React,
 * network or real clock. Its methods don't rely on `this`, so they can be
 * passed around.
 */
export type CoinPageModel = {
  /** Feed one raw WebSocket message, in Binance's wire shape. */
  receive(raw: string): void;
  /**
   * Take a new server evaluation. Only a newer one replaces the current
   * one; `null` (no evaluation) keeps it until there is one.
   */
  evaluate(evaluation: Evaluation | null): void;
  /** The socket the view asked for has opened. */
  socketOpened(): void;
  /**
   * The socket the view asked for has closed, errored or failed to open.
   * Reports after the first, until a new socket is asked for, are ignored.
   */
  socketClosed(): void;
  /**
   * Reconnect at once rather than wait out the backoff, e.g. when the
   * browser comes back online; nothing while a socket is held.
   */
  reconnectNow(): void;
  /** Let the model act on the passage of time, read from its clock. */
  tick(): void;
  /**
   * When the view will next change on its own, so the caller can `tick()`
   * then; `null` when nothing is due.
   */
  nextTickAt(): number | null;
  /** The current view model; the same object until the view changes. */
  view(): CoinPageView;
  /** Be told whenever the view changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
};

/** How long the stats wait for their first data before they are missing. */
const MISSING_AFTER_MS = 15_000;

export function createCoinPageModel({
  coin,
  clock,
  evaluation = null,
  logUnreadable = () => {},
}: {
  /** The Tracked Coin the page presents. */
  coin: TrackedCoin;
  clock: Clock;
  /** The server's evaluation, or `null` when there is none. */
  evaluation?: Evaluation | null;
  /** Told about each discarded message that could not be read. */
  logUnreadable?: (raw: string, reason: string) => void;
}): CoinPageModel {
  const missingAt = clock.now() + MISSING_AFTER_MS;
  let waitedTooLong = false;
  /** The latest 24h stats from the live @ticker stream. */
  let liveStats: Stats24h | undefined;
  /** When the live @ticker stream last delivered 24h stats. */
  let liveStatsAt: number | null = null;
  /** The latest evaluation; its 24h stats snapshot stands in for live data. */
  let latest = evaluation;
  const connection = createConnection(clock);
  const streams = [statsStream(coin.symbol)];
  let current = render();
  const listeners = new Set<() => void>();

  function changed() {
    current = render();
    for (const listener of listeners) listener();
  }

  function render(): CoinPageView {
    const stats = liveStats ?? latest?.stats[coin.symbol];
    const status = connection.status();
    return {
      coin,
      stats: stats
        ? { state: "present", stats: formatStats(stats) }
        : { state: waitedTooLong ? "missing" : "loading" },
      featured:
        latest?.featured === coin.ticker ? { since: latest.evaluatedAt } : null,
      pricesAsOf: liveStatsAt ?? latest?.evaluatedAt ?? null,
      connection: {
        status,
        dimmed: status !== "live",
        stillConnecting: connection.stillConnecting(),
      },
      socket: connection.socket(),
      streams,
    };
  }

  return {
    receive(raw) {
      connection.heard();
      const message = readBinanceMessage(raw);
      switch (message.kind) {
        case "unreadable":
          logUnreadable(raw, message.reason);
          return;
        case "stats24h":
          if (message.symbol !== coin.symbol) return;
          liveStats = message.stats;
          liveStatsAt = clock.now();
          changed();
          return;
      }
    },
    evaluate(next) {
      if (!next) return;
      if (latest && next.evaluatedAt <= latest.evaluatedAt) return;
      latest = next;
      changed();
    },
    socketOpened() {
      if (connection.opened()) changed();
    },
    socketClosed() {
      if (connection.closed()) changed();
    },
    reconnectNow() {
      if (connection.reconnectNow()) changed();
    },
    tick() {
      let viewChanged = false;
      if (!waitedTooLong && clock.now() >= missingAt) {
        waitedTooLong = true;
        viewChanged = true;
      }
      if (connection.tick()) viewChanged = true;
      if (viewChanged) changed();
    },
    nextTickAt() {
      const due = [
        waitedTooLong ? null : missingAt,
        connection.nextTickAt(),
      ].filter((at) => at !== null);
      return due.length > 0 ? Math.min(...due) : null;
    },
    view() {
      return current;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
