import Link from "next/link";
import { CHART_RANGE_SPECS, type ChartRange } from "@/coin-page/chart-range";
import type { CoinPageView } from "@/coin-page/coin-page-model";
import { CandleChart, ChartPlaceholder } from "@/components/candle-chart";
import { ChartRangeSelector } from "@/components/chart-range-selector";
import {
  changeClassName,
  CoinHeading,
  CoinLogo,
  QuoteAsset,
  Stat,
} from "@/components/coin-card";
import { CoinSearch } from "@/components/coin-search";
import { FeaturedBadge } from "@/components/featured-badge";
import { LocalTime } from "@/components/local-time";
import { SectionBoundary } from "@/components/section-boundary";
import { textLinkClassName } from "@/components/text-link";
import type { TrackedCoin } from "@/tracked-coins";

/**
 * The Coin Page's way back: a plain link to the dashboard, which opens as
 * it does from anywhere, remembering nothing of where the visitor was.
 */
function BackToDashboard() {
  return (
    <Link
      href="/"
      className={`-my-1 py-1 text-sm font-medium text-muted pointer-coarse:py-3 ${textLinkClassName}`}
    >
      <span aria-hidden>←</span> Back to dashboard
    </Link>
  );
}

/**
 * The Coin Page's navigation, above its sections: the search across the
 * full width, then "← Back to dashboard". Without a `chartRange`, as in
 * the static shell, the search only shows the coin.
 */
export function CoinPageNavigation({
  coin,
  chartRange,
}: {
  coin: TrackedCoin;
  chartRange: ChartRange | null;
}) {
  return (
    <>
      <CoinSearch coin={coin} chartRange={chartRange} />
      <BackToDashboard />
    </>
  );
}

/**
 * What a Coin Page's sections show: the Coin Page model's view, or, before
 * the page has loaded, its static shell, which has no Chart Range yet.
 */
export type CoinPageSectionsView = Pick<
  CoinPageView,
  "coin" | "stats" | "featured" | "chart" | "rangeStats"
> & { chartRange: ChartRange | null };

/**
 * A Coin Page's sections, top to bottom: the coin header, the Candle chart
 * with its Chart Range selector as the centrepiece, then the 24-hour stats
 * and the Chart Range stats, each stacked on a phone. The chart and the
 * stats sit behind error boundaries of their own, so a crash in one leaves
 * the rest of the page working.
 *
 * Without `onChartRangeChange`, as in the static shell, the Chart Range
 * selector is disabled.
 */
export function CoinPageSections({
  view: { coin, stats, featured, chartRange, chart, rangeStats },
  faultSwitch = false,
  onChartRangeChange,
  onRetryChart,
}: {
  view: CoinPageSectionsView;
  /** Whether the sections obey the test-only fault switch. */
  faultSwitch?: boolean;
  onChartRangeChange?: (range: ChartRange) => void;
  /** Asks again for a Candle history that could not be loaded. */
  onRetryChart?: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <CoinHeader view={{ coin, stats, featured }} />
      <SectionBoundary section="Candle chart" faultSwitch={faultSwitch}>
        <CoinChart
          coinName={coin.name}
          chartRange={chartRange}
          chart={chart}
          // A new coin or Chart Range starts a new chart, fitted to its
          // Candles.
          chartKey={`${coin.ticker}-${chartRange}`}
          onChartRangeChange={onChartRangeChange}
          onRetry={onRetryChart}
        />
      </SectionBoundary>
      <SectionBoundary section="24-hour stats" faultSwitch={faultSwitch}>
        <DayStats data={stats} />
      </SectionBoundary>
      {rangeStats && (
        <SectionBoundary section="Chart Range stats" faultSwitch={faultSwitch}>
          <RangeStatsPanel rangeStats={rangeStats} />
        </SectionBoundary>
      )}
    </div>
  );
}

/**
 * The Coin Page's centrepiece: the Candle chart over the Chart Range, with
 * the selector above it. Its box has a fixed height, so a loading or
 * unavailable chart takes the same place as a drawn one.
 */
function CoinChart({
  coinName,
  chartRange,
  chart,
  chartKey,
  onChartRangeChange,
  onRetry,
}: {
  coinName: string;
  chartRange: ChartRange | null;
  chart: CoinPageView["chart"];
  chartKey: string;
  onChartRangeChange?: (range: ChartRange) => void;
  onRetry?: () => void;
}) {
  return (
    <section aria-label="Candle chart" className="flex flex-col gap-3">
      <ChartRangeSelector range={chartRange} onChange={onChartRangeChange} />
      <div className="flex h-80 flex-col sm:h-96 lg:h-[30rem]">
        {chart.state === "present" && chartRange ? (
          <CandleChart
            key={chartKey}
            coinName={coinName}
            duration={CHART_RANGE_SPECS[chartRange].duration}
            interval={CHART_RANGE_SPECS[chartRange].interval}
            candles={chart.candles}
          />
        ) : (
          <ChartPlaceholder
            state={chart.state === "unavailable" ? "unavailable" : "loading"}
            onRetry={onRetry}
          />
        )}
      </div>
    </section>
  );
}

/**
 * The coin header: the coin's logo, name and ticker, why it is featured
 * when it is the Featured Coin, and its last price and 24h Change at the
 * page's largest size.
 */
function CoinHeader({
  view: { coin, stats, featured },
}: {
  view: Pick<CoinPageView, "coin" | "stats" | "featured">;
}) {
  const present = stats.state === "present" ? stats.stats : null;
  return (
    <section aria-label="Coin header" className="flex flex-col gap-5">
      <div className="flex items-start gap-4 sm:items-center">
        <CoinLogo coin={coin} className="size-12" />
        <div className="flex min-w-0 flex-col gap-1">
          <CoinHeading
            coin={coin}
            level={1}
            className="flex flex-wrap items-baseline gap-x-2"
            nameClassName="text-2xl font-semibold tracking-tight"
            tickerClassName="font-mono text-sm text-muted"
          />
          {featured && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <FeaturedBadge />
              <p className="text-xs text-muted tabular-nums">
                Biggest 24h gain as of <LocalTime epochMs={featured.since} />
              </p>
            </div>
          )}
        </div>
      </div>
      <dl className="flex flex-wrap items-baseline-last gap-x-8 gap-y-3 tabular-nums">
        <Stat
          label="Price"
          data={stats}
          skeleton="w-48"
          valueClassName={`h-10 leading-10 font-semibold tracking-tight whitespace-nowrap ${
            // A seven-digit price steps down on the narrowest phones.
            (present?.price.length ?? 0) >= 12
              ? "text-3xl sm:text-4xl"
              : "text-4xl"
          }`}
        >
          {present?.price} <QuoteAsset />
        </Stat>
        <Stat
          label="24h Change"
          data={stats}
          skeleton="w-16"
          valueClassName={`h-7 leading-7 text-xl font-medium whitespace-nowrap ${changeClassName(stats)}`}
        >
          {present?.change}
        </Stat>
      </dl>
    </section>
  );
}

/** The coin's 24-hour stats, as its Coin Card has them, in a panel. */
function DayStats({ data }: { data: CoinPageView["stats"] }) {
  const stats = data.state === "present" ? data.stats : null;
  return (
    <section
      aria-labelledby="day-stats-heading"
      className="rounded-xl border border-border bg-surface p-5 sm:p-6"
    >
      <h2 id="day-stats-heading" className="text-sm font-medium text-muted">
        24-hour stats
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 tabular-nums sm:grid-cols-3 lg:grid-cols-5">
        <Stat
          label="Price"
          data={data}
          skeleton="w-24"
          valueClassName="h-5 leading-5 font-medium whitespace-nowrap"
        >
          {stats?.price} <QuoteAsset />
        </Stat>
        <Stat
          label="24h Change"
          data={data}
          skeleton="w-14"
          valueClassName={`h-5 leading-5 font-medium whitespace-nowrap ${changeClassName(data)}`}
        >
          {stats?.change}
        </Stat>
        <Stat
          label="24h High"
          data={data}
          skeleton="w-20"
          valueClassName="h-5 leading-5 whitespace-nowrap"
        >
          {stats?.high}
        </Stat>
        <Stat
          label="24h Low"
          data={data}
          skeleton="w-20"
          valueClassName="h-5 leading-5 whitespace-nowrap"
        >
          {stats?.low}
        </Stat>
        <Stat
          label="24h Volume"
          data={data}
          skeleton="w-20"
          valueClassName="h-5 leading-5 whitespace-nowrap"
        >
          {stats?.volume} <QuoteAsset />
        </Stat>
      </dl>
    </section>
  );
}

/**
 * The Chart Range's own change, high and low, over its Candles, labelled
 * with it (e.g. "7D Change"), in a panel like the 24-hour stats'.
 */
function RangeStatsPanel({
  rangeStats: { label, data },
}: {
  rangeStats: NonNullable<CoinPageView["rangeStats"]>;
}) {
  const stats = data.state === "present" ? data.stats : null;
  return (
    <section
      aria-labelledby="range-stats-heading"
      className="rounded-xl border border-border bg-surface p-5 sm:p-6"
    >
      <h2 id="range-stats-heading" className="text-sm font-medium text-muted">
        {label} stats
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 tabular-nums sm:grid-cols-3 lg:grid-cols-5">
        <Stat
          label={`${label} Change`}
          data={data}
          skeleton="w-14"
          valueClassName={`h-5 leading-5 font-medium whitespace-nowrap ${changeClassName(data)}`}
        >
          {stats?.change}
        </Stat>
        <Stat
          label={`${label} High`}
          data={data}
          skeleton="w-20"
          valueClassName="h-5 leading-5 whitespace-nowrap"
        >
          {stats?.high}
        </Stat>
        <Stat
          label={`${label} Low`}
          data={data}
          skeleton="w-20"
          valueClassName="h-5 leading-5 whitespace-nowrap"
        >
          {stats?.low}
        </Stat>
      </dl>
    </section>
  );
}
