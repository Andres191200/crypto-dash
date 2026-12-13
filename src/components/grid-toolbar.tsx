import type { GridQuery } from "@/dashboard/dashboard-model";
import { naturalDirection } from "@/dashboard/grid-query-url";

const SORT_OPTIONS: { value: GridQuery["sort"]; label: string }[] = [
  { value: "default", label: "Default Order" },
  { value: "change", label: "24h Change" },
  { value: "name", label: "Name" },
  { value: "volume", label: "24h Volume" },
];

/** How a sort's direction reads, e.g. "A to Z" for ascending Name. */
function directionLabel(query: GridQuery): string | null {
  switch (query.sort) {
    case "default":
      return null;
    case "name":
      return query.direction === "asc" ? "A to Z" : "Z to A";
    default:
      return query.direction === "asc" ? "low to high" : "high to low";
  }
}

/** The query sorted by `sort`, starting from its natural direction. */
function sortedBy(query: GridQuery, sort: GridQuery["sort"]): GridQuery {
  return sort === "default"
    ? { search: query.search, sort, direction: null }
    : { search: query.search, sort, direction: naturalDirection(sort) };
}

/** 40px tall, 44px under a coarse pointer so each is an easy tap. */
const controlClassName =
  "h-10 pointer-coarse:h-11 rounded-lg border border-border bg-surface text-base focus-visible:border-muted focus-visible:ring-2 focus-visible:ring-muted/30 focus-visible:outline-none sm:text-sm";

/**
 * The controls for the grid, set between the Featured Card and the grid so
 * it is clear they apply to the grid only.
 */
export function GridToolbar({
  query,
  onQueryChange,
}: {
  query: GridQuery;
  onQueryChange: (query: GridQuery) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Grid toolbar"
      className="flex flex-wrap items-center gap-3"
    >
      <div className="relative w-full sm:w-72">
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        >
          <circle cx="8.5" cy="8.5" r="5.75" />
          <path d="m13 13 4 4" />
        </svg>
        <input
          type="search"
          aria-label="Search coins"
          placeholder="Search by name or ticker"
          autoComplete="off"
          spellCheck={false}
          value={query.search}
          onChange={(event) =>
            onQueryChange({ ...query, search: event.target.value })
          }
          // 16px text on small screens, so focusing it doesn't zoom iOS.
          className={`${controlClassName} w-full pr-3 pl-9 placeholder:text-muted`}
        />
      </div>
      <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
        <select
          aria-label="Sort by"
          value={query.sort}
          onChange={(event) =>
            onQueryChange(
              sortedBy(query, event.target.value as GridQuery["sort"]),
            )
          }
          className={`${controlClassName} min-w-0 flex-1 px-3 sm:w-40 sm:flex-none`}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <DirectionToggle query={query} onQueryChange={onQueryChange} />
      </div>
    </div>
  );
}

/**
 * Flips the sort's direction. Default Order has no direction, so there it
 * is disabled.
 */
function DirectionToggle({
  query,
  onQueryChange,
}: {
  query: GridQuery;
  onQueryChange: (query: GridQuery) => void;
}) {
  const label = directionLabel(query);
  return (
    <button
      type="button"
      aria-label={label ? `Sort direction: ${label}` : "Sort direction"}
      disabled={query.sort === "default"}
      onClick={() => {
        if (query.sort === "default") return;
        onQueryChange({
          ...query,
          direction: query.direction === "asc" ? "desc" : "asc",
        });
      }}
      className={`${controlClassName} inline-flex w-32 shrink-0 items-center gap-2 px-3 text-left enabled:hover:border-muted enabled:active:bg-surface-raised disabled:text-muted`}
    >
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4 shrink-0 text-muted"
      >
        {query.direction === "asc" ? (
          <path d="M10 16V4m-4.5 4.5L10 4l4.5 4.5" />
        ) : query.direction === "desc" ? (
          <path d="M10 4v12m-4.5-4.5L10 16l4.5-4.5" />
        ) : (
          <path d="M7 15V5M4 8l3-3 3 3m3-3v10m-3-3 3 3 3-3" />
        )}
      </svg>
      <span className="first-letter:uppercase">{label ?? "Direction"}</span>
    </button>
  );
}
