import { connection } from "next/server";
import { Suspense } from "react";
import { CoinGrid } from "@/components/coin-grid";
import { LiveDashboard } from "@/components/live-dashboard";
import { binanceWsUrl } from "@/config";
import { loadEvaluation } from "@/server/evaluation";
import { trackedCoins } from "@/tracked-coins";

export default function DashboardPage() {
  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-screen-2xl items-center px-4 py-4 sm:px-6">
          <h1 className="text-lg font-semibold tracking-tight">crypto-dash</h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 sm:px-6">
        <Suspense
          fallback={
            <CoinGrid
              cards={trackedCoins.map((coin) => ({
                coin,
                data: { state: "loading" },
              }))}
            />
          }
        >
          <RequestTimeDashboard />
        </Suspense>
      </main>
    </>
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
      evaluation={await loadEvaluation()}
    />
  );
}
