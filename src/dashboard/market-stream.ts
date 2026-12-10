import type { StreamName } from "@/dashboard/binance-message";
import { joinUrl } from "@/url";

/** One open combined-stream socket to Binance. */
export type MarketStream = {
  /**
   * Carry these streams from now on: the socket subscribes and
   * unsubscribes with Binance's SUBSCRIBE and UNSUBSCRIBE messages, on the
   * same connection.
   */
  setStreams(streams: readonly StreamName[]): void;
  /** Closes the socket; once called, it reports nothing more. */
  close(): void;
};

/**
 * The market stream transport: a thin browser adapter that opens one
 * combined-stream WebSocket to Binance and hands every raw message and
 * lifecycle event on, unread.
 */
export function openMarketStream({
  baseUrl,
  streams,
  onMessage,
  onOpen,
  onClose,
}: {
  /** Binance's WebSocket base URL, e.g. `wss://data-stream.binance.vision`. */
  baseUrl: string;
  /** The streams to carry, by their wire names, e.g. `btcusdt@ticker`. */
  streams: readonly StreamName[];
  onMessage: (raw: string) => void;
  onOpen: () => void;
  /** The socket closed, errored or failed to open; may be told twice. */
  onClose: () => void;
}): MarketStream {
  const socket = new WebSocket(
    joinUrl(baseUrl, `/stream?streams=${streams.join("/")}`),
  );
  /** The streams the socket carries, as far as Binance has been told. */
  let carried = new Set(streams);
  let wanted = new Set(streams);
  let requestId = 0;

  /** Tells Binance about any change to the wanted streams. */
  function sync() {
    if (socket.readyState !== WebSocket.OPEN) return;
    const unsubscribe = [...carried].filter((s) => !wanted.has(s));
    const subscribe = [...wanted].filter((s) => !carried.has(s));
    // Each request counts towards Binance's 5 messages a second, so each
    // change is one UNSUBSCRIBE and one SUBSCRIBE at most.
    if (unsubscribe.length > 0) send("UNSUBSCRIBE", unsubscribe);
    if (subscribe.length > 0) send("SUBSCRIBE", subscribe);
    carried = new Set(wanted);
  }

  function send(method: "SUBSCRIBE" | "UNSUBSCRIBE", params: StreamName[]) {
    socket.send(JSON.stringify({ method, params, id: ++requestId }));
  }

  const controller = new AbortController();
  const { signal } = controller;
  socket.addEventListener(
    "message",
    (event) => {
      if (typeof event.data === "string") onMessage(event.data);
    },
    { signal },
  );
  socket.addEventListener(
    "open",
    () => {
      // The streams may have changed while the socket was connecting.
      sync();
      onOpen();
    },
    { signal },
  );
  socket.addEventListener("error", onClose, { signal });
  socket.addEventListener("close", onClose, { signal });
  return {
    setStreams(streams) {
      wanted = new Set(streams);
      sync();
    },
    close() {
      controller.abort();
      socket.close();
    },
  };
}
