import { connection } from "next/server";
import { Suspense } from "react";
import { CoinGrid } from "@/components/coin-grid";
import { DashboardLayout } from "@/components/dashboard-layout";
import { LiveDashboard } from "@/components/live-dashboard";
import { binanceWsUrl, e2eHooksEnabled } from "@/config";
import { loadEvaluation } from "@/server/evaluation";
import { trackedCoins } from "@/tracked-coins";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout
          connection={{
            status: "connecting",
            dimmed: true,
            stillConnecting: false,
          }}
          pricesAsOf={null}
        >
          <CoinGrid
            grid={{
              cards: trackedCoins.map((coin) => ({
                coin,
                data: { state: "loading" },
              })),
              emptyMessage: null,
            }}
          />
        </DashboardLayout>
      }
    >
      <RequestTimeDashboard />
    </Suspense>
  );
}

/**
 * Reads configuration and the evaluation per request, so one build can run
 * anywhere and `next build` never calls Binance.
 */
async function RequestTimeDashboard() {
  await connection();
  return (
    <LiveDashboard
      binanceWsUrl={binanceWsUrl()}
      faultSwitch={e2eHooksEnabled()}
      evaluation={await loadEvaluation()}
    />
  );
}
