import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { readCoinPageAddress } from "@/coin-page/coin-page-address";
import { CHART_RANGE_SPECS, readChartRange } from "@/coin-page/chart-range";
import {
  CoinPageNavigation,
  CoinPageSections,
} from "@/components/coin-page-sections";
import { DashboardLayout } from "@/components/dashboard-layout";
import { LiveCoinPage } from "@/components/live-coin-page";
import { binanceWsUrl, e2eHooksEnabled } from "@/config";
import { loadCandleHistory, loadEvaluation } from "@/server/evaluation";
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
    description: `Live price, 24-hour stats and Candle chart for ${name} (${ticker}) on the Binance Spot market, priced in USDT.`,
  };
}

/**
 * A Tracked Coin's Coin Page, e.g. `/coins/sol`, or `/coins/sol?range=7d`
 * for a Chart Range other than 1D. Any other address under `/coins/` was
 * already redirected or found missing by `src/proxy.ts`, with its real
 * HTTP status.
 */
export default async function CoinPage({
  params,
  searchParams,
}: PageProps<"/coins/[ticker]">) {
  const address = readCoinPageAddress((await params).ticker);
  if (address.kind !== "coin") notFound();
  const { coin } = address;
  // The static shell doesn't know the Chart Range, which is in the query.
  const loading = {
    coin,
    stats: { state: "loading" },
    featured: null,
    chartRange: null,
    chart: { state: "loading" },
    rangeStats: null,
  } as const;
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
          page={{
            navigation: <CoinPageNavigation coin={coin} chartRange={null} />,
          }}
        >
          <CoinPageSections view={loading} />
        </DashboardLayout>
      }
    >
      <RequestTimeCoinPage coin={coin} searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Reads configuration, the evaluation and the Candle history per request,
 * so one build can run anywhere and `next build` never calls Binance. The
 * evaluation is the dashboard's cached one: the Featured state costs no
 * extra Binance call. The Candle history is for the URL's Chart Range, so
 * the chart is there on first paint at any of them.
 */
async function RequestTimeCoinPage({
  coin,
  searchParams,
}: {
  coin: TrackedCoin;
  searchParams: PageProps<"/coins/[ticker]">["searchParams"];
}) {
  await connection();
  const query = await searchParams;
  // A repeated `range` is no Chart Range, so it reads as the default.
  const range = readChartRange({
    get: (name) => {
      const value = query[name];
      return typeof value === "string" ? value : null;
    },
  });
  const [evaluation, candles] = await Promise.all([
    loadEvaluation(),
    loadCandleHistory(coin.symbol, CHART_RANGE_SPECS[range]),
  ]);
  return (
    <LiveCoinPage
      // A model per coin: moving to another coin's page starts afresh.
      key={coin.ticker}
      ticker={coin.ticker}
      binanceWsUrl={binanceWsUrl()}
      faultSwitch={e2eHooksEnabled()}
      evaluation={evaluation}
      candleHistory={{ range, candles }}
    />
  );
}
