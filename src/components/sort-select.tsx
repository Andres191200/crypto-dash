"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { controlClassName } from "@/components/control";
import { Dropdown, DropdownItem } from "@/components/ui/dropdown";
import type { GridQuery } from "@/dashboard/dashboard-model";

type Sort = GridQuery["sort"];

const SORT_CRITERIA: readonly { value: Sort; label: string }[] = [
  { value: "default", label: "Default Order" },
  { value: "change", label: "24h Change" },
  { value: "name", label: "Name" },
  { value: "volume", label: "24h Volume" },
];

/**
 * The grid's sort criterion, as a select-only combobox: the trigger reads
 * "Sort by" and the current criterion and keeps focus, while the list of
 * criteria floats below it. Enter, Space and ↓ open it, ↑/↓ move, Enter
 * picks, Escape closes.
 */
export function SortSelect({
  value,
  onChange,
  className = "",
}: {
  value: Sort;
  onChange: (sort: Sort) => void;
  /** Layout classes from the parent, e.g. its width. */
  className?: string;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  const selectedIndex = SORT_CRITERIA.findIndex(
    (criterion) => criterion.value === value,
  );
  const [open, setOpen] = useState(false);
  /** The option the keyboard is on while the list is open. */
  const [active, setActive] = useState(selectedIndex);

  function show() {
    setActive(selectedIndex);
    setOpen(true);
  }

  function pick(index: number) {
    setOpen(false);
    const sort = SORT_CRITERIA[index].value;
    if (sort !== value) onChange(sort);
  }

  function onKeyDown(event: KeyboardEvent) {
    const last = SORT_CRITERIA.length - 1;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive(Math.min(active + 1, last));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive(Math.max(active - 1, 0));
        break;
      case "Home":
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        event.preventDefault();
        setActive(last);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        pick(active);
        break;
      case "Escape":
        event.preventDefault();
        setOpen(false);
        break;
      case "Tab":
        // Tab picks the active criterion and moves on, as a select does.
        pick(active);
        break;
    }
  }

  return (
    <Dropdown
      open={open}
      listId={listId}
      labelledBy={labelId}
      className={className}
      trigger={
        <div
          role="combobox"
          tabIndex={0}
          aria-labelledby={labelId}
          aria-haspopup="listbox"
          aria-controls={listId}
          aria-expanded={open}
          aria-activedescendant={open ? optionId(active) : undefined}
          onClick={() => (open ? setOpen(false) : show())}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
          className={`${controlClassName} flex w-full cursor-pointer items-center gap-2 px-3 select-none hover:border-muted`}
        >
          <span id={labelId} className="shrink-0 text-muted">
            Sort by
          </span>
          <span className="min-w-0 flex-1 truncate">
            {SORT_CRITERIA[selectedIndex].label}
          </span>
          {/* Points down when closed and up when open, turning with the
              panel's opening; under reduced motion it flips at once. */}
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`size-4 shrink-0 text-muted transition-[rotate] duration-200 ease-out motion-reduce:transition-none ${
              open ? "rotate-180" : ""
            }`}
          >
            <path d="m5.5 8 4.5 4.5L14.5 8" />
          </svg>
        </div>
      }
    >
      {SORT_CRITERIA.map((criterion, index) => (
        <DropdownItem
          key={criterion.value}
          id={optionId(index)}
          selected={index === selectedIndex}
          active={index === active}
          onSelect={() => pick(index)}
          onHighlight={() => setActive(index)}
        >
          {criterion.label}
        </DropdownItem>
      ))}
    </Dropdown>
  );
}
