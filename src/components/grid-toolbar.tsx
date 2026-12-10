import type { GridQuery } from "@/dashboard/dashboard-model";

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
          className="h-10 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-base placeholder:text-muted focus-visible:border-muted focus-visible:ring-2 focus-visible:ring-muted/30 focus-visible:outline-none sm:text-sm"
        />
      </div>
    </div>
  );
}
