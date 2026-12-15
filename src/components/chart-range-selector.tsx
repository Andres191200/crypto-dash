import {
  CHART_RANGE_SPECS,
  CHART_RANGES,
  type ChartRange,
} from "@/coin-page/chart-range";
import { SegmentedControl } from "@/components/segmented-control";

const options = CHART_RANGES.map((range) => ({
  value: range,
  label: CHART_RANGE_SPECS[range].label,
  spoken: CHART_RANGE_SPECS[range].spokenLabel,
}));

/**
 * The Coin Page's Chart Range selector: 1D, 7D, 1M or 1Y, as a row of
 * radio buttons like the Featured Card's Candle interval selector.
 */
export function ChartRangeSelector({
  range,
  onChange,
}: {
  /** The Chart Range selected; `null` while the page is still loading. */
  range: ChartRange | null;
  /** Without it, while the page is still loading, the selector is disabled. */
  onChange?: (range: ChartRange) => void;
}) {
  return (
    <SegmentedControl
      legend="Chart Range"
      name="chart-range"
      options={options}
      value={range}
      onChange={onChange}
    />
  );
}
