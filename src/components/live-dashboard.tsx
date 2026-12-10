"use client";

import { CoinGrid } from "@/components/coin-grid";
import { FeaturedCard } from "@/components/featured-card";
import type { Evaluation } from "@/dashboard/dashboard-model";
import { useEvaluationRefresh } from "@/dashboard/use-evaluation-refresh";
import { useLiveDashboard } from "@/dashboard/use-live-dashboard";

/** The dashboard, kept live by the visitor's own Binance stream. */
export function LiveDashboard({
  binanceWsUrl,
  evaluation,
}: {
  binanceWsUrl: string;
  /** The server's evaluation, or `null` when there is none. */
  evaluation: Evaluation | null;
}) {
  const view = useLiveDashboard(binanceWsUrl, evaluation);
  useEvaluationRefresh();
  return (
    <div className="flex flex-col gap-6">
      {view.featured && <FeaturedCard card={view.featured} />}
      <CoinGrid cards={view.grid.cards} />
    </div>
  );
}
