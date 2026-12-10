import {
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
            className="cursor-pointer rounded-md px-3 py-1.5 text-muted select-none hover:text-foreground has-checked:bg-surface-raised has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-muted/40"
          >
            <input
              type="radio"
              name="candle-interval"
              value={choice}
              checked={choice === interval}
              onChange={() => onChange(choice)}
              className="sr-only"
            />
            {choice}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
