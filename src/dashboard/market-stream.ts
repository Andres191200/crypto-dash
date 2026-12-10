import type { TrackedCoin } from "@/tracked-coins";

/**
 * The market stream transport: a thin browser adapter that opens one
 * combined-stream WebSocket to Binance and hands every raw message and
 * lifecycle event on, unread. Returns a function that closes the socket;
 * once called, the socket reports nothing more.
 */
export function openMarketStream({
  baseUrl,
  coins,
  onMessage,
  onOpen,
  onClose,
}: {
  /** Binance's WebSocket base URL, e.g. `wss://data-stream.binance.vision`. */
  baseUrl: string;
  coins: readonly TrackedCoin[];
  onMessage: (raw: string) => void;
  onOpen: () => void;
  /** The socket closed, errored or failed to open; may be told twice. */
  onClose: () => void;
}): () => void {
  const streams = coins.map((coin) => `${coin.symbol.toLowerCase()}@ticker`);
  const socket = new WebSocket(
    `${baseUrl.replace(/\/$/, "")}/stream?streams=${streams.join("/")}`,
  );
  const controller = new AbortController();
  const { signal } = controller;
  socket.addEventListener(
    "message",
    (event) => {
      if (typeof event.data === "string") onMessage(event.data);
    },
    { signal },
  );
  socket.addEventListener("open", onOpen, { signal });
  socket.addEventListener("error", onClose, { signal });
  socket.addEventListener("close", onClose, { signal });
  return () => {
    controller.abort();
    socket.close();
  };
}
