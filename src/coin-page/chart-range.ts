import {
  CANDLE_INTERVAL_MS,
  type CandleInterval,
} from "@/dashboard/candle-interval";

/**
 * The Chart Ranges a Coin Page's Candle chart covers, by their URL values:
 * 1D, 7D, 1M and 1Y.
 */
export const CHART_RANGES = ["1d", "7d", "1m", "1y"] as const;
export type ChartRange = (typeof CHART_RANGES)[number];

/** The Chart Range a Coin Page opens with: the dashboard's 24 hours. */
export const DEFAULT_CHART_RANGE: ChartRange = "1d";

/** How a Chart Range is drawn and named. */
export type ChartRangeSpec = {
  /** As the page labels it, e.g. "1M" (and "1M Change"). */
  label: string;
  /** The label spelled out, as a screen reader should say it, e.g. "1 month". */
  spokenLabel: string;
  /**
   * The time its Candle chart covers, as it is read aloud, e.g. "30 days".
   */
  duration: string;
  /** The fixed Candle interval it is drawn at. */
  interval: CandleInterval;
  /** How many Candles of that interval cover its duration. */
  candles: number;
};

const DAY_MS = 24 * 60 * 60_000;

/** The Candles of `interval` that cover `days` days. */
function candlesCovering(days: number, interval: CandleInterval) {
  return { interval, candles: (days * DAY_MS) / CANDLE_INTERVAL_MS[interval] };
}

/** Each Chart Range: 96, 168, 180 and 365 Candles. */
export const CHART_RANGE_SPECS: Record<ChartRange, ChartRangeSpec> = {
  "1d": {
    label: "1D",
    spokenLabel: "1 day",
    duration: "24 hours",
    ...candlesCovering(1, "15m"),
  },
  "7d": {
    label: "7D",
    spokenLabel: "7 days",
    duration: "7 days",
    ...candlesCovering(7, "1h"),
  },
  "1m": {
    label: "1M",
    spokenLabel: "1 month",
    duration: "30 days",
    ...candlesCovering(30, "4h"),
  },
  "1y": {
    label: "1Y",
    spokenLabel: "1 year",
    duration: "365 days",
    ...candlesCovering(365, "1d"),
  },
};

/** The time a Chart Range's chart keeps, in ms. */
export function chartRangeWindowMs(range: ChartRange): number {
  const { interval, candles } = CHART_RANGE_SPECS[range];
  return candles * CANDLE_INTERVAL_MS[interval];
}

/** Whether `value` is a Chart Range's URL value, e.g. read from a URL. */
export function isChartRange(value: unknown): value is ChartRange {
  return (CHART_RANGES as readonly unknown[]).includes(value);
}

/**
 * The Chart Range as it lives in the Coin Page's URL: `range`, left out for
 * the default 1D. An unknown value reads as the default.
 */
export function readChartRange(params: {
  get(name: string): string | null;
}): ChartRange {
  const range = params.get("range");
  return isChartRange(range) ? range : DEFAULT_CHART_RANGE;
}

/** Writes `range` into `params`, in place; other parameters are kept. */
export function writeChartRange(
  params: URLSearchParams,
  range: ChartRange,
): void {
  if (range === DEFAULT_CHART_RANGE) params.delete("range");
  else params.set("range", range);
}
