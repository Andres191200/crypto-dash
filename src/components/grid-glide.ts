import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { CoinCardView } from "@/dashboard/dashboard-model";
import type { Ticker } from "@/tracked-coins";

/**
 * The re-sort glide. When the grid's cards come in a new relative order (the
 * visitor picked a sort, or a live sort re-sorted), they are first shown in
 * the order they had, then moved to the new one as a view transition, so
 * each card glides to its new place (see globals.css) instead of jumping
 * while being read. Cards that only appear or disappear, as a search
 * filters the grid, change at once: typing is too frequent to animate.
 */
export function useGlidingOrder(
  cards: readonly CoinCardView[],
): readonly CoinCardView[] {
  const target = cards.map((card) => card.coin.ticker);
  /** The order of the last re-sort shown; may hold cards since filtered out. */
  const [shown, setShown] = useState<readonly Ticker[]>(target);
  const reorders = !sameRelativeOrder(shown, target);

  const targetKey = target.join();
  useLayoutEffect(() => {
    if (!reorders) return;
    const next = targetKey.split(",") as Ticker[];
    glide(() => setShown(next));
  }, [reorders, targetKey]);

  return reorders ? inOrder(cards, shown) : cards;
}

/** Applies `update` as a view transition, where the browser can. */
function glide(update: () => void): void {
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

/** Whether the tickers both lists hold come in the same order in each. */
function sameRelativeOrder(
  a: readonly Ticker[],
  b: readonly Ticker[],
): boolean {
  const inB = new Set(b);
  const inA = new Set(a);
  const common = a.filter((ticker) => inB.has(ticker));
  return b
    .filter((ticker) => inA.has(ticker))
    .every((ticker, i) => ticker === common[i]);
}

/** `cards` in the order of `order`; cards it doesn't hold go last. */
function inOrder(
  cards: readonly CoinCardView[],
  order: readonly Ticker[],
): CoinCardView[] {
  const rank = (card: CoinCardView) => {
    const at = order.indexOf(card.coin.ticker);
    return at === -1 ? order.length : at;
  };
  return [...cards].sort((a, b) => rank(a) - rank(b));
}
