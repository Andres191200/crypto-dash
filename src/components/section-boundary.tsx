"use client";

import { catchError, type ErrorInfo } from "next/error";
import { useSyncExternalStore, type ReactNode } from "react";

/**
 * An error boundary around one section of the dashboard, such as the
 * Featured Card or the Coin Card grid: if the section crashes, only it is
 * replaced, by a compact notice naming it, and the rest of the page keeps
 * working.
 */
export function SectionBoundary({
  section,
  faultSwitch = false,
  children,
}: {
  /** The section's name, as the notice shows it, e.g. "Featured Card". */
  section: string;
  /**
   * Whether the test-only fault switch can crash this section: only when
   * the server runs for end-to-end tests, so it is inert in production.
   */
  faultSwitch?: boolean;
  children: ReactNode;
}) {
  return (
    <Boundary section={section}>
      {faultSwitch && <InjectedFault section={section} />}
      {children}
    </Boundary>
  );
}

const Boundary = catchError(SectionFallback);

/** The notice a crashed section shows in its place. */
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

const subscribeToNothing = () => () => {};

/**
 * Test-only fault switch: the section named by `window.__cryptoDashFault`
 * throws as it renders in the browser, so end-to-end tests can crash a
 * section on purpose (e2e/section-errors.spec.ts). It is rendered only when
 * the server runs with `E2E=1`.
 */
function InjectedFault({ section }: { section: string }) {
  const fault = useSyncExternalStore(
    subscribeToNothing,
    () => (window as { __cryptoDashFault?: string }).__cryptoDashFault ?? null,
    () => null,
  );
  if (fault === section) {
    throw new Error(`Injected fault in the ${section}`);
  }
  return null;
}
