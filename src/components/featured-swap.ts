import { asViewTransition } from "@/components/view-transition";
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
  if (swaps) asViewTransition(() => model.evaluate(evaluation));
  else model.evaluate(evaluation);
}
