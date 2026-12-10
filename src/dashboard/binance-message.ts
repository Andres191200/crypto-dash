/**
 * Reading raw messages from Binance's combined-stream WebSocket, and its
 * REST 24h stats and Candles. Every message is checked against the wire shape we
 * rely on, so an upstream format change is discarded instead of breaking
 * the dashboard.
 */

/**
 * The 24h stats of one Symbol over the rolling 24 hours ending now, as
 * numbers; Binance calls them its 24-hour ticker.
 */
export type Stats24h = {
  lastPrice: number;
  /** 24h Change as a percentage, e.g. `-4.924`. */
  changePercent: number;
  high: number;
  low: number;
  /** 24h Volume in the Quote Asset (USDT), never the base volume. */
  quoteVolume: number;
};

/**
 * One Candle of a Symbol: its open, high, low, close and volume over one
 * interval, as numbers. "Kline" is only Binance's wire name for it.
 */
export type Candle = {
  /** When the Candle's interval starts, epoch ms; it identifies the Candle. */
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** The amount traded over the interval, in the base asset (e.g. SOL). */
  volume: number;
};

export type BinanceMessage =
  | { kind: "stats24h"; symbol: string; stats: Stats24h }
  /** A Candle as it stands now; `closed` once its interval has ended. */
  | {
      kind: "candle";
      symbol: string;
      /** The Candle interval, in Binance's notation, e.g. `15m`. */
      interval: string;
      candle: Candle;
      closed: boolean;
    }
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

  if (data.e === "24hrTicker") return readStats24h(data);
  if (data.e === "kline") return readCandle(data);
  return unreadable(`unexpected event ${JSON.stringify(data.e)}`);
}

/** A `@kline_<interval>` message: the Candle is in `k`. */
function readCandle(data: Record<string, unknown>): BinanceMessage {
  const { s: symbol, k: kline } = data;
  if (typeof symbol !== "string" || !isRecord(kline)) {
    return unreadable("@kline message without a Symbol or Candle");
  }
  const { t: openTime, i: interval, x: closed } = kline;
  const open = decimal(kline.o);
  const high = decimal(kline.h);
  const low = decimal(kline.l);
  const close = decimal(kline.c);
  const volume = decimal(kline.v);
  if (
    typeof openTime !== "number" ||
    typeof interval !== "string" ||
    typeof closed !== "boolean" ||
    open === null ||
    high === null ||
    low === null ||
    close === null ||
    volume === null
  ) {
    return unreadable("@kline message with missing or malformed fields");
  }
  return {
    kind: "candle",
    symbol,
    interval,
    candle: { openTime, open, high, low, close, volume },
    closed,
  };
}

function readStats24h(data: Record<string, unknown>): BinanceMessage {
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
    kind: "stats24h",
    symbol,
    stats: { lastPrice, changePercent, high, low, quoteVolume },
  };
}

/**
 * Reads the body of a REST `GET /api/v3/ticker/24hr?symbol=...` response;
 * `null` when it doesn't have the shape we rely on.
 */
export function readStats24hResponse(body: unknown): Stats24h | null {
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

/**
 * Reads the body of a REST `GET /api/v3/klines` response, oldest Candle
 * first; `null` when it doesn't have the shape we rely on. Each kline is a
 * positional array: `[openTime, "open", "high", "low", "close", "volume",
 * ...]`.
 */
export function readCandlesResponse(body: unknown): Candle[] | null {
  if (!Array.isArray(body)) return null;
  const candles: Candle[] = [];
  for (const kline of body) {
    if (!Array.isArray(kline)) return null;
    const [openTime, ...fields] = kline;
    const [open, high, low, close, volume] = fields.slice(0, 5).map(decimal);
    if (
      typeof openTime !== "number" ||
      open == null ||
      high == null ||
      low == null ||
      close == null ||
      volume == null
    ) {
      return null;
    }
    candles.push({ openTime, open, high, low, close, volume });
  }
  return candles;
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
