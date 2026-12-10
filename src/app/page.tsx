import { connection } from "next/server";
import { Suspense } from "react";
import { CoinGrid } from "@/components/coin-grid";
import { DashboardLayout } from "@/components/dashboard-layout";
import { LiveDashboard } from "@/components/live-dashboard";
import { binanceWsUrl } from "@/config";
import { trackedCoins } from "@/tracked-coins";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout connection={{ status: "live", dimmed: false }}>
          <CoinGrid
            cards={trackedCoins.map((coin) => ({
              coin,
              data: { state: "loading" },
            }))}
          />
        </DashboardLayout>
      }
    >
      <RequestTimeDashboard />
    </Suspense>
  );
}

/** Reads configuration per request, so one build can run anywhere. */
async function RequestTimeDashboard() {
  await connection();
  return <LiveDashboard binanceWsUrl={binanceWsUrl()} />;
}
