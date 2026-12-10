"use client";

import { CoinGrid } from "@/components/coin-grid";
import { DashboardLayout } from "@/components/dashboard-layout";
import { ReconnectingToast } from "@/components/reconnecting-toast";
import { useLiveDashboard } from "@/dashboard/use-live-dashboard";

/** The dashboard, kept live by the visitor's own Binance stream. */
export function LiveDashboard({ binanceWsUrl }: { binanceWsUrl: string }) {
  const view = useLiveDashboard(binanceWsUrl);
  return (
    <>
      <DashboardLayout connection={view.connection}>
        <CoinGrid cards={view.grid.cards} />
      </DashboardLayout>
      <ReconnectingToast
        reconnecting={view.connection.status === "reconnecting"}
      />
    </>
  );
}
