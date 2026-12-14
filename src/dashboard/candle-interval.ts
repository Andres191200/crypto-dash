/**
 * The Featured Card's Candle intervals, in Binance's notation; all are
 * native to Binance, which has no 10m.
 */
export const CANDLE_INTERVALS = ["5m", "15m", "30m", "1h"] as const;
export type CandleInterval = (typeof CANDLE_INTERVALS)[number];

/**
 * Each Candle interval spelled out, as a screen reader should say it:
 * read aloud, "15m" sounds like 15 metres.
 */
export const CANDLE_INTERVAL_NAMES: Record<CandleInterval, string> = {
  "5m": "5 minutes",
  "15m": "15 minutes",
  "30m": "30 minutes",
  "1h": "1 hour",
};

/** The Candle interval the dashboard opens with, and the evaluation's. */
export const DEFAULT_CANDLE_INTERVAL: CandleInterval = "15m";

/** Each Candle interval's length, in ms. */
export const CANDLE_INTERVAL_MS: Record<CandleInterval, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "30m": 30 * 60_000,
  "1h": 60 * 60_000,
};

/** The Candle chart always covers the last 24 hours. */
export const CHART_WINDOW_MS = 24 * 60 * 60_000;

/**
 * How many Candles of each interval make the last 24 hours, which the
 * chart always covers: 288, 96, 48 and 24.
 */
export const CANDLES_IN_24_HOURS = Object.fromEntries(
  CANDLE_INTERVALS.map((interval) => [
    interval,
    CHART_WINDOW_MS / CANDLE_INTERVAL_MS[interval],
  ]),
) as Record<CandleInterval, number>;

/** Whether `value` is one of the Candle intervals, e.g. read from a URL. */
export function isCandleInterval(value: unknown): value is CandleInterval {
  return (CANDLE_INTERVALS as readonly unknown[]).includes(value);
}
