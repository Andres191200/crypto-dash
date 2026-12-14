import {
  CANDLE_INTERVAL_NAMES,
  CANDLE_INTERVALS,
  type CandleInterval,
} from "@/dashboard/dashboard-model";

/**
 * The Featured Card's Candle interval selector: 5m, 15m, 30m or 1h, as a
 * row of radio buttons, so the arrow keys move between intervals.
 */
export function CandleIntervalSelector({
  interval,
  onChange,
}: {
  interval: CandleInterval;
  onChange: (interval: CandleInterval) => void;
}) {
  return (
    <fieldset className="self-start">
      <legend className="sr-only">Candle interval</legend>
      <div className="flex rounded-lg border border-border bg-surface p-0.5 text-xs font-medium tabular-nums">
        {CANDLE_INTERVALS.map((choice) => (
          <label
            key={choice}
            // Under a coarse pointer each segment grows to a 44px tap
            // target; pressing it lights the label, as hover does for a
            // mouse.
            className="flex cursor-pointer items-center rounded-md px-3 py-1.5 text-muted select-none hover:text-foreground active:text-foreground pointer-coarse:h-11 pointer-coarse:px-4 pointer-coarse:text-sm has-checked:bg-surface-raised has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-muted"
          >
            <input
              type="radio"
              name="candle-interval"
              value={choice}
              checked={choice === interval}
              onChange={() => onChange(choice)}
              className="sr-only"
            />
            <span aria-hidden>{choice}</span>
            <span className="sr-only">{CANDLE_INTERVAL_NAMES[choice]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
