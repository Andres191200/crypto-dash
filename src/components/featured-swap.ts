import { flushSync } from "react-dom";
import type { DashboardModel, Evaluation } from "@/dashboard/dashboard-model";

/**
 * Hands a new evaluation to the model. When it changes the Featured Coin,
 * the change runs as a view transition: the Featured Card crossfades to the
 * new coin, the previous Featured Coin's Coin Card fades into its place in
 * the grid, and the cards between glide over (see globals.css).
 */
export function evaluateWithSwap(
  model: DashboardModel,
  evaluation: Evaluation | null,
): void {
  const featuredNow = model.view().featured?.coin.ticker ?? null;
  const swaps = evaluation !== null && evaluation.featured !== featuredNow;
  if (
    !swaps ||
    typeof document.startViewTransition !== "function" ||
    document.visibilityState === "hidden"
  ) {
    model.evaluate(evaluation);
    return;
  }
  const transition = document.startViewTransition(() => {
    flushSync(() => model.evaluate(evaluation));
  });
  // A skipped transition still applies the update; nothing to report.
  transition.ready.catch(() => {});
}
