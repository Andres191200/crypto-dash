/**
 * Reading raw messages from Binance's combined-stream WebSocket, and its
 * REST 24h stats and Candles. Every message is checked against the wire
 * shape we rely on, so an upstream format change is discarded instead of
 * breaking the dashboard.
 */
import {
  isCandleInterval,
  type CandleInterval,
} from "@/dashboard/candle-interval";
import { isCoinSymbol, type CoinSymbol } from "@/tracked-coins";

/**
 * A Binance stream, by its wire name: a Symbol's `@ticker` (its 24h stats)
 * or its `@kline_<interval>` (its Candles at an interval).
 */
export type StreamName =
  | `${Lowercase<CoinSymbol>}@ticker`
  | `${Lowercase<CoinSymbol>}@kline_${CandleInterval}`;

/** The stream of a Symbol's 24h stats, e.g. `btcusdt@ticker`. */
export function statsStream(symbol: CoinSymbol): StreamName {
  return `${lowercase(symbol)}@ticker`;
}

/** The stream of a Symbol's Candles at an interval, e.g. `solusdt@kline_15m`. */
export function candleStream(
  symbol: CoinSymbol,
  interval: CandleInterval,
): StreamName {
  return `${lowercase(symbol)}@kline_${interval}`;
}

function lowercase<S extends string>(text: S): Lowercase<S> {
  return text.toLowerCase() as Lowercase<S>;
}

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
  | { kind: "stats24h"; symbol: CoinSymbol; stats: Stats24h }
  /** A Candle as it stands now; `closed` once its interval has ended. */
  | {
      kind: "candle";
      symbol: CoinSymbol;
      interval: CandleInterval;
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
  const values = decimals({
    open: kline.o,
    high: kline.h,
    low: kline.l,
    close: kline.c,
    volume: kline.v,
  });
  if (
    typeof openTime !== "number" ||
    typeof interval !== "string" ||
    typeof closed !== "boolean" ||
    values === null
  ) {
    return unreadable("@kline message with missing or malformed fields");
  }
  if (!isCoinSymbol(symbol)) return notTracked(symbol);
  if (!isCandleInterval(interval)) {
    return unreadable(`${interval} is not a Candle interval`);
  }
  return {
    kind: "candle",
    symbol,
    interval,
    candle: { openTime, ...values },
    closed,
  };
}

function readStats24h(data: Record<string, unknown>): BinanceMessage {
  const symbol = data.s;
  const stats = decimals({
    lastPrice: data.c,
    changePercent: data.P,
    high: data.h,
    low: data.l,
    quoteVolume: data.q,
  });
  if (typeof symbol !== "string" || stats === null) {
    return unreadable("@ticker message with missing or malformed fields");
  }
  if (!isCoinSymbol(symbol)) return notTracked(symbol);
  return { kind: "stats24h", symbol, stats };
}

/**
 * Reads the body of a REST `GET /api/v3/ticker/24hr?symbol=...` response;
 * `null` when it doesn't have the shape we rely on.
 */
export function readStats24hResponse(body: unknown): Stats24h | null {
  if (!isRecord(body)) return null;
  return decimals({
    lastPrice: body.lastPrice,
    changePercent: body.priceChangePercent,
    high: body.highPrice,
    low: body.lowPrice,
    quoteVolume: body.quoteVolume,
  });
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
    const [openTime, open, high, low, close, volume] = kline;
    const values = decimals({ open, high, low, close, volume });
    if (typeof openTime !== "number" || values === null) return null;
    candles.push({ openTime, ...values });
  }
  return candles;
}

/**
 * Reads named fields that Binance sends as decimal strings, e.g. prices and
 * volumes; `null` when any is missing or malformed.
 */
function decimals<Name extends string>(
  fields: Record<Name, unknown>,
): Record<Name, number> | null {
  const values = {} as Record<Name, number>;
  for (const name of Object.keys(fields) as Name[]) {
    const value = decimal(fields[name]);
    if (value === null) return null;
    values[name] = value;
  }
  return values;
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

/** Market data for a Symbol the dashboard never subscribes to. */
function notTracked(symbol: string): BinanceMessage {
  return unreadable(`${symbol} is not a Tracked Coin`);
}
