/**
 * Every Candle interval a chart is drawn at, in Binance's notation: the
 * Featured Card's, and the longer ones of the Coin Page's 1M and 1Y Chart
 * Ranges. All are native to Binance, which has no 10m.
 */
export const CANDLE_INTERVALS = ["5m", "15m", "30m", "1h", "4h", "1d"] as const;
export type CandleInterval = (typeof CANDLE_INTERVALS)[number];

/** The Featured Card's Candle intervals, the ones its selector offers. */
export const FEATURED_CANDLE_INTERVALS = [
  "5m",
  "15m",
  "30m",
  "1h",
] as const satisfies readonly CandleInterval[];
export type FeaturedCandleInterval = (typeof FEATURED_CANDLE_INTERVALS)[number];

/**
 * Each Candle interval spelled out, as a screen reader should say it:
 * read aloud, "15m" sounds like 15 metres.
 */
export const CANDLE_INTERVAL_NAMES: Record<CandleInterval, string> = {
  "5m": "5 minutes",
  "15m": "15 minutes",
  "30m": "30 minutes",
  "1h": "1 hour",
  "4h": "4 hours",
  "1d": "1 day",
};

/** The Candle interval the dashboard opens with, and the evaluation's. */
export const DEFAULT_CANDLE_INTERVAL: FeaturedCandleInterval = "15m";

/** Each Candle interval's length, in ms. */
export const CANDLE_INTERVAL_MS: Record<CandleInterval, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "30m": 30 * 60_000,
  "1h": 60 * 60_000,
  "4h": 4 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

/** The Featured Card's Candle chart always covers the last 24 hours. */
export const CHART_WINDOW_MS = 24 * 60 * 60_000;

/**
 * How many Candles of each of the Featured Card's intervals make the last
 * 24 hours, which its chart always covers: 288, 96, 48 and 24.
 */
export const CANDLES_IN_24_HOURS = Object.fromEntries(
  FEATURED_CANDLE_INTERVALS.map((interval) => [
    interval,
    CHART_WINDOW_MS / CANDLE_INTERVAL_MS[interval],
  ]),
) as Record<FeaturedCandleInterval, number>;

/**
 * Whether `value` is any Candle interval, e.g. read from a `@kline`
 * message.
 */
export function isCandleInterval(value: unknown): value is CandleInterval {
  return (CANDLE_INTERVALS as readonly unknown[]).includes(value);
}

/**
 * Whether `value` is one of the Featured Card's Candle intervals, e.g. read
 * from the dashboard's URL.
 */
export function isFeaturedCandleInterval(
  value: unknown,
): value is FeaturedCandleInterval {
  return (FEATURED_CANDLE_INTERVALS as readonly unknown[]).includes(value);
}
