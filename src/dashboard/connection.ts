import { earliest, type Clock } from "@/dashboard/clock";

/**
 * Whether the dashboard is receiving live market data. Whenever it is not
 * Live, card data is dimmed so stale numbers never pass as live. The page
 * starts Connecting: it claims Live only once a socket has opened, and a
 * socket that fails before then is not a drop to recover from.
 */
export type ConnectionStatus =
  | "connecting"
  | "live"
  | "reconnecting"
  | "disconnected";

/** The Connection Status as a page shows it. */
export type ConnectionView = {
  status: ConnectionStatus;
  /** Whether data is dimmed, as it is whenever the feed is not Live. */
  dimmed: boolean;
  /** Whether the first connection has been Connecting for too long. */
  stillConnecting: boolean;
};

/**
 * The market stream socket the transport should hold: while it is `null`,
 * none, until the next reconnect is due; a new `attempt` means open a fresh
 * socket in place of any other.
 */
export type SocketRequest = { attempt: number } | null;

/** Reconnect backoff: 1 s, 2 s, 4 s and so on, capped at 30 s. */
const FIRST_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;
/**
 * Reconnecting gives way to Disconnected after 30 s or 5 sockets that failed
 * to open, whichever comes first; retries then run every 30 s.
 */
const DISCONNECTED_AFTER_MS = 30_000;
const DISCONNECTED_AFTER_ATTEMPTS = 5;
/**
 * `@ticker` pushes every second, so a socket silent this long has stalled,
 * even if it is still open.
 */
const STALLED_AFTER_MS = 10_000;
/**
 * A first connection still not open this long is slow, and the page says
 * so rather than leave the visitor on a bare "Connecting".
 */
const STILL_CONNECTING_AFTER_MS = 5_000;

/**
 * The Connection Status machine: which socket to hold, whether the feed is
 * Live, and when to reconnect. Each method returns whether the status or
 * the socket asked for changed.
 */
export type Connection = {
  view(): ConnectionView;
  socket(): SocketRequest;
  /** The socket delivered a message, of any kind: it is not stalled. */
  heard(): void;
  opened(): boolean;
  /** Reports after the first, until a new socket is asked for, are ignored. */
  closed(): boolean;
  /**
   * Skips the wait for a pending reconnect, e.g. when the browser comes
   * back online; nothing while a socket is held.
   */
  reconnectNow(): boolean;
  tick(): boolean;
  nextTickAt(): number | null;
};

export function createConnection(clock: Clock): Connection {
  let status: ConnectionStatus = "connecting";
  let attempt = 1;
  let socket: SocketRequest = { attempt };
  /** Whether the current socket has opened. */
  let socketOpen = false;
  /**
   * When the feed dropped, or the page started connecting, while it is not
   * Live.
   */
  let droppedAt = clock.now();
  /** Reconnect attempts made since the feed dropped or the page loaded. */
  let retries = 0;
  /** Sockets that failed to open since the feed dropped or the page loaded. */
  let failedAttempts = 0;
  /** When the next reconnect is due, while there is no socket. */
  let reconnectAt: number | null = null;
  /**
   * When the socket last showed life: when it was asked for, opened or
   * delivered a message. Silence for too long means the feed has stalled.
   */
  let lastHeardAt = clock.now();
  /** Whether the first connection has been slow to open. */
  let slow = false;

  /**
   * The socket closed, failed or stalled: let it go and schedule the next
   * reconnect.
   */
  function drop() {
    const now = clock.now();
    if (status === "live") {
      status = "reconnecting";
      droppedAt = now;
      retries = 0;
      failedAttempts = 0;
    }
    if (!socketOpen) failedAttempts++;
    socketOpen = false;
    socket = null;
    if (
      failedAttempts >= DISCONNECTED_AFTER_ATTEMPTS ||
      now >= droppedAt + DISCONNECTED_AFTER_MS
    ) {
      status = "disconnected";
    }
    reconnectAt =
      now +
      (status === "disconnected"
        ? MAX_BACKOFF_MS
        : Math.min(FIRST_BACKOFF_MS * 2 ** retries, MAX_BACKOFF_MS));
  }

  /** Asks for a fresh socket in place of the pending reconnect. */
  function reconnect(now: number) {
    reconnectAt = null;
    retries++;
    socket = { attempt: ++attempt };
    lastHeardAt = now;
  }

  /**
   * Whether the page is still trying to get the feed going, before it gives
   * up and is Disconnected.
   */
  function stillTrying(): boolean {
    return status === "connecting" || status === "reconnecting";
  }

  return {
    view: () => ({
      status,
      dimmed: status !== "live",
      stillConnecting: status === "connecting" && slow,
    }),
    socket: () => socket,
    heard() {
      lastHeardAt = clock.now();
    },
    opened() {
      if (socket === null) return false;
      socketOpen = true;
      lastHeardAt = clock.now();
      status = "live";
      return true;
    },
    closed() {
      if (socket === null) return false;
      drop();
      return true;
    },
    reconnectNow() {
      if (reconnectAt === null) return false;
      reconnect(clock.now());
      return true;
    },
    tick() {
      const now = clock.now();
      let changed = false;
      if (socket !== null && now >= lastHeardAt + STALLED_AFTER_MS) {
        drop();
        changed = true;
      }
      if (reconnectAt !== null && now >= reconnectAt) {
        reconnect(now);
        changed = true;
      }
      if (
        status === "connecting" &&
        !slow &&
        now >= droppedAt + STILL_CONNECTING_AFTER_MS
      ) {
        slow = true;
        changed = true;
      }
      if (stillTrying() && now >= droppedAt + DISCONNECTED_AFTER_MS) {
        status = "disconnected";
        changed = true;
      }
      return changed;
    },
    nextTickAt() {
      return earliest(
        socket === null ? null : lastHeardAt + STALLED_AFTER_MS,
        reconnectAt,
        stillTrying() ? droppedAt + DISCONNECTED_AFTER_MS : null,
        status === "connecting" && !slow
          ? droppedAt + STILL_CONNECTING_AFTER_MS
          : null,
      );
    },
  };
}
