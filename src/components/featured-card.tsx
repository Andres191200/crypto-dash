import Link from "next/link";
import { coinPagePath } from "@/coin-page/coin-page-address";
import { CandleChart, ChartPlaceholder } from "@/components/candle-chart";
import { CandleIntervalSelector } from "@/components/candle-interval-selector";
import {
  changeClassName,
  CoinHeading,
  CoinLogo,
  Stat,
} from "@/components/coin-card";
import { FeaturedBadge } from "@/components/featured-badge";
import { LocalTime } from "@/components/local-time";
import { textLinkClassName } from "@/components/text-link";
import type {
  FeaturedCandleInterval,
  FeaturedCardView,
} from "@/dashboard/dashboard-model";

/**
 * The full-width card presenting the Featured Coin: why it is featured, as
 * of when, the same live stats as a Coin Card, and the Candle chart of the move
 * that made it featured.
 */
export function FeaturedCard({
  card: { coin, data, featuredSince, chart },
  candleInterval,
  onCandleIntervalChange,
  onRetryChart,
}: {
  card: FeaturedCardView;
  candleInterval: FeaturedCandleInterval;
  onCandleIntervalChange: (interval: FeaturedCandleInterval) => void;
  /** Asks again for a Candle history that could not be loaded. */
  onRetryChart: () => void;
}) {
  const stats = data.state === "present" ? data.stats : null;
  const change = changeClassName(data);

  return (
    <section
      aria-label="Featured Card"
      // Named so a Featured Card swap crossfades it (globals.css).
      style={{ viewTransitionName: "featured-card" }}
      // A grid, so from 1280px up the interval selector can share the
      // readout's row, right above the chart it controls, while the chart's
      // row takes whatever height the card has left.
      className="grid grid-rows-[auto_auto_auto_1fr] rounded-2xl border border-border bg-surface p-5 sm:min-h-[28rem] sm:p-6 lg:min-h-[36rem] xl:grid-cols-[1fr_auto] xl:grid-rows-[auto_auto_1fr]"
    >
      <div className="flex items-start gap-4 sm:items-center xl:col-span-2">
        <CoinLogo coin={coin} className="size-12" />
        <div className="flex min-w-0 flex-col gap-1">
          <CoinHeading
            coin={coin}
            className="flex items-baseline gap-2"
            nameClassName="text-2xl font-semibold tracking-tight"
            tickerClassName="font-mono text-sm text-muted"
          />
          {/* Why it is featured, and as of when, read as one line; the
              24h Change itself is in the stats below. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <FeaturedBadge />
            <p className="text-xs text-muted tabular-nums">
              Biggest 24h gain as of <LocalTime epochMs={featuredSince} />
            </p>
          </div>
        </div>
        {/* An explicit link rather than a linked card: the card holds the
            interval selector, and controls can't nest inside a link. */}
        <Link
          href={coinPagePath(coin.ticker)}
          className={`ml-auto shrink-0 py-1 text-sm font-medium whitespace-nowrap text-muted pointer-coarse:py-3 ${textLinkClassName}`}
        >
          View {coin.ticker} <span aria-hidden>→</span>
        </Link>
      </div>

      {/* From 1024px up the price leads one row, and the stats it supports
          follow on its baseline. A seven-digit coin wraps rather than
          overflowing. */}
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 tabular-nums sm:grid-cols-[auto_auto_auto_auto] sm:justify-start lg:flex lg:flex-wrap lg:items-baseline-last lg:gap-x-10">
        <Stat
          label="Price"
          data={data}
          skeleton="w-48"
          className="col-span-2 flex flex-col gap-1 sm:col-span-4 lg:pr-6"
          valueClassName={`h-10 leading-10 font-semibold tracking-tight whitespace-nowrap ${
            // A seven-digit price steps down on the narrowest phones.
            (stats?.price.length ?? 0) >= 12 ? "text-3xl sm:text-4xl" : "text-4xl"
          }`}
          unit
        >
          {stats?.price}
        </Stat>
        <Stat
          label="24h Change"
          data={data}
          skeleton="w-14"
          valueClassName={`h-5 leading-5 font-medium ${change}`}
          change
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
          unit
        >
          {stats?.volume}
        </Stat>
      </dl>

      <div className="mt-6 justify-self-start xl:mt-0 xl:self-end">
        <CandleIntervalSelector
          interval={candleInterval}
          onChange={onCandleIntervalChange}
        />
      </div>

      <div className="mt-3 flex flex-col xl:col-span-2 xl:mt-5">
        {chart.state === "present" ? (
          // A new coin or interval starts a new chart, fitted to its 24 hours.
          <CandleChart
            key={`${coin.ticker}-${candleInterval}`}
            coinName={coin.name}
            duration="24 hours"
            interval={candleInterval}
            candles={chart.candles}
          />
        ) : (
          <ChartPlaceholder state={chart.state} onRetry={onRetryChart} />
        )}
      </div>
    </section>
  );
}

/**
 * The Featured Card's place on a red day: no Tracked Coin is up over 24h,
 * so none is featured, and the page says so, and as of when, rather than
 * leave a gap that reads as a fault. Drawn as absent: a dashed outline.
 */
export function NoFeaturedCoin({ evaluatedAt }: { evaluatedAt: number }) {
  return (
    <section
      aria-label="Featured Coin"
      className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted"
    >
      <p>No coin is up over 24h, so none is featured.</p>
      <p className="text-xs tabular-nums">
        As of <LocalTime epochMs={evaluatedAt} />
      </p>
    </section>
  );
}
