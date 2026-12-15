/**
 * A segmented control: a row of radio buttons drawn as segments in a
 * track, so the arrow keys move between options. Each option shows a short
 * label and gives screen readers its spoken name, e.g. "15m" and
 * "15 minutes".
 */
export function SegmentedControl<Value extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  /** What the options choose, as screen readers announce the group. */
  legend: string;
  /** The radio group's name, unique on the page. */
  name: string;
  options: readonly { value: Value; label: string; spoken: string }[];
  /** The option selected; `null` for none yet, e.g. before the page loads. */
  value: Value | null;
  /** Without it, e.g. in a page's static shell, the control is disabled. */
  onChange?: (value: Value) => void;
}) {
  return (
    <fieldset className="self-start">
      <legend className="sr-only">{legend}</legend>
      <div className="flex rounded-lg border border-border bg-surface p-0.5 text-xs font-medium tabular-nums">
        {options.map((option) => (
          <label
            key={option.value}
            // Under a coarse pointer each segment grows to a 44px tap
            // target; pressing it lights the label, as hover does for a
            // mouse.
            className="flex cursor-pointer items-center rounded-md px-3 py-1.5 text-muted select-none hover:text-foreground active:text-foreground pointer-coarse:h-11 pointer-coarse:px-4 pointer-coarse:text-sm has-checked:bg-surface-raised has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-muted"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              // A static shell has no handler to give, so none is set.
              onChange={onChange && (() => onChange(option.value))}
              disabled={!onChange}
              className="sr-only"
            />
            <span aria-hidden>{option.label}</span>
            <span className="sr-only">{option.spoken}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
