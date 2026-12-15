import { useId, useMemo, type ReactNode } from "react";

/**
 * The element ids a `Dropdown` and its trigger point at each other with:
 * the trigger's, its label's, the list's and each option's, by its index,
 * for the trigger's `aria-activedescendant`. They stay the same across
 * renders, so effects can depend on them.
 */
export function useDropdownIds() {
  const id = useId();
  return useMemo(
    () => ({
      triggerId: `${id}-trigger`,
      labelId: `${id}-label`,
      listId: `${id}-list`,
      optionId: (index: number) => `${id}-option-${index}`,
    }),
    [id],
  );
}

/**
 * A floating panel anchored below its trigger, holding a list of options
 * (`DropdownItem`s). It overlays the content, so opening it never moves the
 * layout. The trigger owns focus and the keyboard; the panel only shows.
 *
 * Motion: the panel scales out of its trigger and fades, and goes back the
 * same way, as a transition so a quick reopen retargets instead of
 * restarting. Opening takes 200ms and closing 150ms, both on the strong
 * ease-out. `visibility` flips only once the exit ends, which takes the
 * closed list out of the accessibility tree. Under reduced motion it only
 * fades.
 */
export function Dropdown({
  open,
  trigger,
  listId,
  labelledBy,
  emptyMessage = null,
  children,
  className = "",
}: {
  open: boolean;
  /** The control the panel is anchored to, e.g. a combobox. */
  trigger: ReactNode;
  /** The list's id, for the trigger's `aria-controls`. */
  listId: string;
  /** The id of the element naming the list, e.g. the trigger's label. */
  labelledBy: string;
  /** What the panel says when the list has no options, e.g. "No coins match". */
  emptyMessage?: string | null;
  children: ReactNode;
  /** Layout classes from the parent, e.g. its width. */
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      {trigger}
      <div
        // A press inside the panel must not take focus from the trigger,
        // which would close it before the press lands on an option.
        onMouseDown={(event) => event.preventDefault()}
        className={`absolute top-full left-0 z-20 mt-2 min-w-full origin-top rounded-xl border border-border bg-surface p-1 shadow-xl shadow-black/50 transition-[opacity,scale,visibility] ease-out ${
          open
            ? "visible scale-100 opacity-100 duration-200"
            : "invisible scale-95 opacity-0 duration-150 motion-reduce:scale-100"
        }`}
      >
        {/* A long list scrolls inside the panel rather than past the page. */}
        <ul
          role="listbox"
          id={listId}
          aria-labelledby={labelledBy}
          className="max-h-[min(24rem,60dvh)] overflow-y-auto overscroll-contain"
        >
          {children}
        </ul>
        {/* Always rendered, so the message is announced when it appears. */}
        <div role="status">
          {emptyMessage && (
            <p className="flex h-9 items-center rounded-lg border border-dashed border-border px-3 text-base text-muted pointer-coarse:h-11 sm:text-sm">
              {emptyMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * One option in a `Dropdown`, showing whatever it is given. The current
 * value's option carries a check mark. The active one, where the keyboard
 * or the pointer is, is lifted to the raised tone and is the selected
 * option to assistive technology, as the WAI-ARIA combobox patterns have
 * it: the trigger points at it with `aria-activedescendant`.
 */
export function DropdownItem({
  id,
  current,
  active,
  onSelect,
  onHighlight,
  children,
}: {
  id: string;
  /** Whether the option is the current value, e.g. the sort criterion. */
  current: boolean;
  /** Whether the keyboard or the pointer is on the option. */
  active: boolean;
  onSelect: () => void;
  /** The pointer moved onto the option. */
  onHighlight: () => void;
  children: ReactNode;
}) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      onClick={onSelect}
      onPointerMove={active ? undefined : onHighlight}
      // At least 36px (44px under a coarse pointer), taller for content of
      // more than one line.
      className={`flex min-h-9 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-base whitespace-nowrap select-none pointer-coarse:min-h-11 sm:text-sm ${
        active ? "bg-surface-raised" : ""
      }`}
    >
      <span className="min-w-0 flex-1">{children}</span>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`size-4 shrink-0 text-muted ${current ? "" : "invisible"}`}
      >
        <path d="m4.5 10.5 3.5 3.5 7.5-8" />
      </svg>
    </li>
  );
}
