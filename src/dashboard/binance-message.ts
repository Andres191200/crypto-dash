/**
 * Reading raw messages from Binance's combined-stream WebSocket, and its
 * REST 24-hour ticker. Every message is checked against the wire shape we
 * rely on, so an upstream format change is discarded instead of breaking
 * the dashboard.
 */

/** The latest rolling 24-hour ticker of one Symbol, as numbers. */
export type Ticker24h = {
  lastPrice: number;
  /** 24h Change as a percentage, e.g. `-4.924`. */
  changePercent: number;
  high: number;
  low: number;
  /** 24h Volume in the Quote Asset (USDT), never the base volume. */
  quoteVolume: number;
};

export type BinanceMessage =
  | { kind: "ticker"; symbol: string; ticker: Ticker24h }
  /** A frame that is not market data, such as a SUBSCRIBE response. */
  | { kind: "ignored" }
  | { kind: "unreadable"; reason: string };

export function readBinanceMessage(raw: string): BinanceMessage {
  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    return unreadable("not JSON");
  }
  if (!isRecord(message)) return unreadable("not an object");

  // Replies to SUBSCRIBE / UNSUBSCRIBE (`{result, id}`) and request errors
  // (`{code, msg}`) carry no market data.
  if ("id" in message || ("code" in message && "msg" in message)) {
    return { kind: "ignored" };
  }

  const { stream, data } = message;
  if (typeof stream !== "string" || !isRecord(data)) {
    return unreadable("not a combined-stream message");
  }
  // Sent ahead of server maintenance; the drop that follows is handled like
  // any other.
  if (data.e === "serverShutdown") return { kind: "ignored" };

  if (data.e === "24hrTicker") return readTicker(data);
  return unreadable(`unexpected event ${JSON.stringify(data.e)}`);
}

function readTicker(data: Record<string, unknown>): BinanceMessage {
  const symbol = data.s;
  const lastPrice = decimal(data.c);
  const changePercent = decimal(data.P);
  const high = decimal(data.h);
  const low = decimal(data.l);
  const quoteVolume = decimal(data.q);
  if (
    typeof symbol !== "string" ||
    lastPrice === null ||
    changePercent === null ||
    high === null ||
    low === null ||
    quoteVolume === null
  ) {
    return unreadable("@ticker message with missing or malformed fields");
  }
  return {
    kind: "ticker",
    symbol,
    ticker: { lastPrice, changePercent, high, low, quoteVolume },
  };
}

/**
 * Reads the body of a REST `GET /api/v3/ticker/24hr?symbol=...` response;
 * `null` when it doesn't have the shape we rely on.
 */
export function readTicker24hResponse(body: unknown): Ticker24h | null {
  if (!isRecord(body)) return null;
  const lastPrice = decimal(body.lastPrice);
  const changePercent = decimal(body.priceChangePercent);
  const high = decimal(body.highPrice);
  const low = decimal(body.lowPrice);
  const quoteVolume = decimal(body.quoteVolume);
  if (
    lastPrice === null ||
    changePercent === null ||
    high === null ||
    low === null ||
    quoteVolume === null
  ) {
    return null;
  }
  return { lastPrice, changePercent, high, low, quoteVolume };
}

/** Binance sends prices and volumes as decimal strings, e.g. `"47432.18"`. */
function decimal(value: unknown): number | null {
  if (typeof value !== "string" || !/^-?\d+(\.\d+)?$/.test(value)) return null;
  return Number(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unreadable(reason: string): BinanceMessage {
  return { kind: "unreadable", reason };
}
