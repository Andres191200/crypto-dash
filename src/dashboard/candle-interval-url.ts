import {
  DEFAULT_CANDLE_INTERVAL,
  isCandleInterval,
  type CandleInterval,
} from "@/dashboard/dashboard-model";

/**
 * The Featured Card's Candle interval as it lives in the URL: `interval`,
 * left out for the default 15m. An unknown value reads as the default.
 */
export function readCandleInterval(params: {
  get(name: string): string | null;
}): CandleInterval {
  const interval = params.get("interval");
  return isCandleInterval(interval) ? interval : DEFAULT_CANDLE_INTERVAL;
}

/** Writes `interval` into `params`, in place; other parameters are kept. */
export function writeCandleInterval(
  params: URLSearchParams,
  interval: CandleInterval,
): void {
  if (interval === DEFAULT_CANDLE_INTERVAL) params.delete("interval");
  else params.set("interval", interval);
}
