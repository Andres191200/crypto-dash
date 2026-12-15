import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { readCoinPageAddress } from "@/coin-page/coin-page-address";
import {
  BackToDashboard,
  CoinPageSections,
} from "@/components/coin-page-sections";
import { DashboardLayout } from "@/components/dashboard-layout";
import { LiveCoinPage } from "@/components/live-coin-page";
import { binanceWsUrl, e2eHooksEnabled } from "@/config";
import { loadEvaluation } from "@/server/evaluation";
import { trackedCoins, type TrackedCoin } from "@/tracked-coins";

/**
 * Every Tracked Coin's Coin Page, by its canonical lowercase address. Their
 * static shells are prerendered at build; the data is not (see
 * `RequestTimeCoinPage`).
 */
export function generateStaticParams() {
  return trackedCoins.map((coin) => ({ ticker: coin.ticker.toLowerCase() }));
}

export async function generateMetadata({
  params,
}: PageProps<"/coins/[ticker]">): Promise<Metadata> {
  const address = readCoinPageAddress((await params).ticker);
  if (address.kind !== "coin") return {};
  const { name, ticker } = address.coin;
  return {
    title: `${name} (${ticker}) · crypto-dash`,
    description: `Live price and 24-hour stats for ${name} (${ticker}) on the Binance Spot market, priced in USDT.`,
  };
}

/**
 * A Tracked Coin's Coin Page, e.g. `/coins/sol`. Any other address under
 * `/coins/` was already redirected or found missing by `src/proxy.ts`,
 * with its real HTTP status.
 */
export default async function CoinPage({
  params,
}: PageProps<"/coins/[ticker]">) {
  const address = readCoinPageAddress((await params).ticker);
  if (address.kind !== "coin") notFound();
  const { coin } = address;
  const loading = { coin, stats: { state: "loading" }, featured: null } as const;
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
          page={{ navigation: <BackToDashboard /> }}
        >
          <CoinPageSections view={loading} />
        </DashboardLayout>
      }
    >
      <RequestTimeCoinPage coin={coin} />
    </Suspense>
  );
}

/**
 * Reads configuration and the evaluation per request, so one build can run
 * anywhere and `next build` never calls Binance. The evaluation is the
 * dashboard's cached one: the Featured state costs no extra Binance call.
 */
async function RequestTimeCoinPage({ coin }: { coin: TrackedCoin }) {
  await connection();
  return (
    <LiveCoinPage
      // A model per coin: moving to another coin's page starts afresh.
      key={coin.ticker}
      ticker={coin.ticker}
      binanceWsUrl={binanceWsUrl()}
      faultSwitch={e2eHooksEnabled()}
      evaluation={await loadEvaluation()}
    />
  );
}
