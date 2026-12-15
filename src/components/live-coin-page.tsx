"use client";

import type { Evaluation } from "@/coin-page/coin-page-model";
import { useLiveCoinPage } from "@/coin-page/use-live-coin-page";
import {
  BackToDashboard,
  CoinPageSections,
} from "@/components/coin-page-sections";
import { DashboardLayout } from "@/components/dashboard-layout";
import { ReconnectingToast } from "@/components/reconnecting-toast";
import { useEvaluationRefresh } from "@/dashboard/use-evaluation-refresh";
import { trackedCoins, type Ticker } from "@/tracked-coins";

/**
 * A Coin Page, kept live by the visitor's own Binance stream for the coin,
 * and following the server's evaluation as the dashboard does.
 */
export function LiveCoinPage({
  ticker,
  binanceWsUrl,
  evaluation,
  faultSwitch = false,
}: {
  ticker: Ticker;
  binanceWsUrl: string;
  /** The server's evaluation, or `null` when there is none. */
  evaluation: Evaluation | null;
  /**
   * Whether the sections obey the test-only fault switch; the server sets
   * it only when it runs for end-to-end tests.
   */
  faultSwitch?: boolean;
}) {
  const coin = trackedCoins.find((c) => c.ticker === ticker);
  if (!coin) throw new Error(`${ticker} is not a Tracked Coin`);
  const view = useLiveCoinPage(coin, binanceWsUrl, evaluation);
  useEvaluationRefresh();
  return (
    <>
      <DashboardLayout
        connection={view.connection}
        pricesAsOf={view.pricesAsOf}
        page={{ navigation: <BackToDashboard /> }}
      >
        <CoinPageSections view={view} faultSwitch={faultSwitch} />
      </DashboardLayout>
      <ReconnectingToast
        reconnecting={view.connection.status === "reconnecting"}
      />
    </>
  );
}
