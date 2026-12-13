"use client";

import { buttonClassName } from "@/components/button";

/**
 * The friendly page shown when an error escapes every section's boundary,
 * so a visitor is never left with a blank screen. Reload starts the page
 * afresh: a new evaluation and a new market stream.
 */
export function ErrorPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <h1 className="text-lg font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="text-sm text-muted">
          The dashboard ran into a problem it couldn’t recover from. Reloading
          the page usually fixes it.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={buttonClassName}
        >
          Reload
        </button>
      </div>
    </main>
  );
}
