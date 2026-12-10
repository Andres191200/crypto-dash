import type { TrackedCoin } from "@/tracked-coins";

/**
 * The market stream transport: a thin browser adapter that opens one
 * combined-stream WebSocket to Binance and hands every raw message on,
 * unread. Returns a function that closes the socket.
 */
export function openMarketStream({
  baseUrl,
  coins,
  onMessage,
}: {
  /** Binance's WebSocket base URL, e.g. `wss://data-stream.binance.vision`. */
  baseUrl: string;
  coins: readonly TrackedCoin[];
  onMessage: (raw: string) => void;
}): () => void {
  const streams = coins.map((coin) => `${coin.symbol.toLowerCase()}@ticker`);
  const socket = new WebSocket(
    `${baseUrl.replace(/\/$/, "")}/stream?streams=${streams.join("/")}`,
  );
  socket.addEventListener("message", (event) => {
    if (typeof event.data === "string") onMessage(event.data);
  });
  return () => socket.close();
}
