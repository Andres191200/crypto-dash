"use client";

import { catchError, type ErrorInfo } from "next/error";

/**
 * The compact notice a crashed section shows in its place, so the rest of
 * the page keeps working around it. React reports the error to the console.
 */
function SectionFallback(
  { section }: { section: string },
  { retry }: ErrorInfo,
) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border px-4 py-3"
    >
      <p className="text-sm text-muted">The {section} couldn’t be shown.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="h-8 rounded-lg border border-border bg-surface px-3 text-sm font-medium hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-muted/30 focus-visible:outline-none"
      >
        Try again
      </button>
    </div>
  );
}

/**
 * An error boundary around one section of the dashboard, such as the
 * Featured Card or the Coin Card grid: if the section crashes, only it is
 * replaced, by a compact notice naming it.
 */
export const SectionBoundary = catchError(SectionFallback);
