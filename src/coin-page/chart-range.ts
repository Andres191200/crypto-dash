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
  /** As the page labels it, e.g. "7D" (and "7D Change"). */
  label: string;
  /** Spelled out, as a screen reader should say it, e.g. "7 days". */
  name: string;
  /** The time it covers, as it is read aloud, e.g. "7 days". */
  span: string;
  /** The fixed Candle interval it is drawn at. */
  interval: CandleInterval;
  /** How many Candles of that interval it covers. */
  candles: number;
};

export const CHART_RANGE_SPECS: Record<ChartRange, ChartRangeSpec> = {
  "1d": {
    label: "1D",
    name: "1 day",
    span: "24 hours",
    interval: "15m",
    candles: 96,
  },
  "7d": {
    label: "7D",
    name: "7 days",
    span: "7 days",
    interval: "1h",
    candles: 168,
  },
  "1m": {
    label: "1M",
    name: "1 month",
    span: "30 days",
    interval: "4h",
    candles: 180,
  },
  "1y": {
    label: "1Y",
    name: "1 year",
    span: "365 days",
    interval: "1d",
    candles: 365,
  },
};

/** The span of time a Chart Range's chart keeps, in ms. */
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
