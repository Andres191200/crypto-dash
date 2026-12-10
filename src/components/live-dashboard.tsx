"use client";

import { CoinGrid } from "@/components/coin-grid";
import { useLiveDashboard } from "@/dashboard/use-live-dashboard";

/** The dashboard, kept live by the visitor's own Binance stream. */
export function LiveDashboard({ binanceWsUrl }: { binanceWsUrl: string }) {
  const view = useLiveDashboard(binanceWsUrl);
  return <CoinGrid cards={view.grid.cards} />;
}
