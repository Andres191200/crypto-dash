import { flushSync } from "react-dom";

/**
 * Applies a React state update as a view transition, so the elements it
 * moves animate as globals.css says. Where the browser has no view
 * transitions, or the page is hidden, the update applies at once.
 */
export function asViewTransition(update: () => void): void {
  if (
    typeof document.startViewTransition !== "function" ||
    document.visibilityState === "hidden"
  ) {
    update();
    return;
  }
  const transition = document.startViewTransition(() => flushSync(update));
  // A skipped transition still applies the update; nothing to report.
  transition.ready.catch(() => {});
}
