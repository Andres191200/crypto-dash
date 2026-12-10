"use client";

import { CoinGrid } from "@/components/coin-grid";
import { DashboardLayout } from "@/components/dashboard-layout";
import { FeaturedCard } from "@/components/featured-card";
import { GridToolbar } from "@/components/grid-toolbar";
import { ReconnectingToast } from "@/components/reconnecting-toast";
import type { Evaluation } from "@/dashboard/dashboard-model";
import { useCandleInterval } from "@/dashboard/use-candle-interval";
import { useEvaluationRefresh } from "@/dashboard/use-evaluation-refresh";
import { useGridQuery } from "@/dashboard/use-grid-query";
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
  const [query, setQuery] = useGridQuery();
  const [candleInterval, setCandleInterval] = useCandleInterval();
  const view = useLiveDashboard(
    binanceWsUrl,
    evaluation,
    query,
    candleInterval,
  );
  useEvaluationRefresh();
  return (
    <>
      <DashboardLayout connection={view.connection}>
        <div className="flex flex-col gap-6">
          {view.featured && (
            <FeaturedCard
              card={view.featured}
              candleInterval={view.candleInterval}
              onCandleIntervalChange={setCandleInterval}
            />
          )}
          {/* The toolbar sits with the grid it applies to. */}
          <div className="flex flex-col gap-4">
            <GridToolbar query={query} onQueryChange={setQuery} />
            <CoinGrid grid={view.grid} />
          </div>
        </div>
      </DashboardLayout>
      <ReconnectingToast
        reconnecting={view.connection.status === "reconnecting"}
      />
    </>
  );
}
