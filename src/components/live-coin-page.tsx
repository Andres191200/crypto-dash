"use client";

import type { ChartRange } from "@/coin-page/chart-range";
import type { Candle, Evaluation } from "@/coin-page/coin-page-model";
import { useChartRange } from "@/coin-page/use-chart-range";
import { useLiveCoinPage } from "@/coin-page/use-live-coin-page";
import {
  CoinPageNavigation,
  CoinPageSections,
} from "@/components/coin-page-sections";
import { DashboardLayout } from "@/components/dashboard-layout";
import { ReconnectingToast } from "@/components/reconnecting-toast";
import { useEvaluationRefresh } from "@/dashboard/use-evaluation-refresh";
import { trackedCoins, type Ticker } from "@/tracked-coins";

/**
 * A Coin Page, kept live by the visitor's own Binance stream for the coin,
 * following the server's evaluation as the dashboard does, and the
 * visitor's Chart Range, kept in the URL.
 */
export function LiveCoinPage({
  ticker,
  binanceWsUrl,
  evaluation,
  candleHistory,
  faultSwitch = false,
}: {
  ticker: Ticker;
  binanceWsUrl: string;
  /** The server's evaluation, or `null` when there is none. */
  evaluation: Evaluation | null;
  /**
   * The coin's Candle history the server loaded for the URL's Chart Range;
   * `candles` is `null` when it failed.
   */
  candleHistory: { range: ChartRange; candles: readonly Candle[] | null };
  /**
   * Whether the sections obey the test-only fault switch; the server sets
   * it only when it runs for end-to-end tests.
   */
  faultSwitch?: boolean;
}) {
  const coin = trackedCoins.find((c) => c.ticker === ticker);
  if (!coin) throw new Error(`${ticker} is not a Tracked Coin`);
  const [chartRange, setChartRange] = useChartRange();
  const { view, retryCandleHistory } = useLiveCoinPage({
    coin,
    binanceWsUrl,
    evaluation,
    chartRange,
    candleHistory,
  });
  useEvaluationRefresh();
  return (
    <>
      <DashboardLayout
        connection={view.connection}
        pricesAsOf={view.pricesAsOf}
        page={{
          navigation: <CoinPageNavigation coin={coin} chartRange={chartRange} />,
        }}
      >
        <CoinPageSections
          view={view}
          faultSwitch={faultSwitch}
          onChartRangeChange={setChartRange}
          onRetryChart={retryCandleHistory}
        />
      </DashboardLayout>
      <ReconnectingToast
        reconnecting={view.connection.status === "reconnecting"}
      />
    </>
  );
}
