"use client";

import { CoinGrid } from "@/components/coin-grid";
import { DashboardLayout } from "@/components/dashboard-layout";
import { FeaturedCard, NoFeaturedCoin } from "@/components/featured-card";
import { evaluateWithSwap } from "@/components/featured-swap";
import { GridToolbar } from "@/components/grid-toolbar";
import { ReconnectingToast } from "@/components/reconnecting-toast";
import { SectionBoundary } from "@/components/section-boundary";
import type { Evaluation } from "@/dashboard/dashboard-model";
import { useCandleInterval } from "@/dashboard/use-candle-interval";
import { useEvaluationRefresh } from "@/dashboard/use-evaluation-refresh";
import { useGridQuery } from "@/dashboard/use-grid-query";
import { useLiveDashboard } from "@/dashboard/use-live-dashboard";

/** The dashboard, kept live by the visitor's own Binance stream. */
export function LiveDashboard({
  binanceWsUrl,
  evaluation,
  faultSwitch = false,
}: {
  binanceWsUrl: string;
  /**
   * Whether the sections obey the test-only fault switch; the server sets
   * it only when it runs for end-to-end tests.
   */
  faultSwitch?: boolean;
  /** The server's evaluation, or `null` when there is none. */
  evaluation: Evaluation | null;
}) {
  const [query, setQuery] = useGridQuery();
  const [candleInterval, setCandleInterval] = useCandleInterval();
  const { view, retryCandleHistory } = useLiveDashboard(
    binanceWsUrl,
    evaluation,
    query,
    candleInterval,
    // A new Featured Coin swaps in as a view transition.
    evaluateWithSwap,
  );
  useEvaluationRefresh();
  return (
    <>
      <DashboardLayout
        connection={view.connection}
        pricesAsOf={view.pricesAsOf}
      >
        <div className="flex flex-col gap-6">
          {view.featured ? (
            // A new Featured Coin gets a fresh Featured Card, even after a
            // crash.
            <SectionBoundary
              key={view.featured.coin.ticker}
              section="Featured Card"
              faultSwitch={faultSwitch}
            >
              <FeaturedCard
                card={view.featured}
                candleInterval={view.candleInterval}
                onCandleIntervalChange={setCandleInterval}
                onRetryChart={retryCandleHistory}
              />
            </SectionBoundary>
          ) : (
            // A red day: no coin is up, so none is featured, and the page
            // says so rather than open on the toolbar.
            view.evaluatedAt !== null && (
              <NoFeaturedCoin evaluatedAt={view.evaluatedAt} />
            )
          )}
          {/* The toolbar sits with the grid it applies to. */}
          <SectionBoundary section="Coin Card grid" faultSwitch={faultSwitch}>
            <div className="flex flex-col gap-4">
              <GridToolbar query={query} onQueryChange={setQuery} />
              <CoinGrid grid={view.grid} />
            </div>
          </SectionBoundary>
        </div>
      </DashboardLayout>
      <ReconnectingToast
        reconnecting={view.connection.status === "reconnecting"}
      />
    </>
  );
}
