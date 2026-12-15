import { controlClassName } from "@/components/control";

export type SelectOption<T extends string> = { value: T; label: string };

/**
 * A native dropdown over a fixed set of options. `onChange` gets the chosen
 * option's value, typed as one of `options`' values.
 */
export function Select<T extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
}: {
  /** The accessible name, e.g. "Sort by". */
  label: string;
  options: readonly SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Layout classes from the parent, e.g. its width. */
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      // Every value the select can hold comes from `options`, so it is a T.
      onChange={(event) => onChange(event.target.value as T)}
      className={`${controlClassName} px-3 ${className}`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
