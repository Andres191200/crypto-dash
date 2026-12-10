"use client";

import { CoinCard } from "@/components/coin-card";
import { useGlidingOrder } from "@/components/grid-glide";
import type { DashboardView } from "@/dashboard/dashboard-model";

/**
 * The grid of Coin Cards, in the order given, or the message explaining
 * why it is empty. When the order changes, cards glide to their new places.
 */
export function CoinGrid({
  grid: { cards, emptyMessage },
}: {
  grid: DashboardView["grid"];
}) {
  const shown = useGlidingOrder(cards);
  if (emptyMessage !== null) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
        {emptyMessage}
      </p>
    );
  }
  return (
    <ul
      aria-label="Coin Cards"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {shown.map((card) => (
        <li
          key={card.coin.ticker}
          // Named so a Featured Card swap or a re-sort can move each card
          // (globals.css).
          className="[view-transition-class:coin-card]"
          style={{ viewTransitionName: `coin-${card.coin.ticker}` }}
        >
          <CoinCard card={card} />
        </li>
      ))}
    </ul>
  );
}
