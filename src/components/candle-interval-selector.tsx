import { SegmentedControl } from "@/components/segmented-control";
import {
  CANDLE_INTERVAL_NAMES,
  FEATURED_CANDLE_INTERVALS,
  type FeaturedCandleInterval,
} from "@/dashboard/dashboard-model";

const options = FEATURED_CANDLE_INTERVALS.map((interval) => ({
  value: interval,
  label: interval,
  spoken: CANDLE_INTERVAL_NAMES[interval],
}));

/**
 * The Featured Card's Candle interval selector: 5m, 15m, 30m or 1h, as a
 * row of radio buttons, so the arrow keys move between intervals.
 */
export function CandleIntervalSelector({
  interval,
  onChange,
}: {
  interval: FeaturedCandleInterval;
  onChange: (interval: FeaturedCandleInterval) => void;
}) {
  return (
    <SegmentedControl
      legend="Candle interval"
      name="candle-interval"
      options={options}
      value={interval}
      onChange={onChange}
    />
  );
}
