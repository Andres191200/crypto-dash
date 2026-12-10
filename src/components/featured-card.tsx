import {
  CandleChart,
  ChartLoading,
  ChartUnavailable,
} from "@/components/candle-chart";
import { CandleIntervalSelector } from "@/components/candle-interval-selector";
import {
  changeClassName,
  CoinHeading,
  CoinLogo,
  QuoteAsset,
  Stat,
  StatValue,
} from "@/components/coin-card";
import { LocalTime } from "@/components/local-time";
import type {
  CandleInterval,
  FeaturedCardView,
} from "@/dashboard/dashboard-model";

/**
 * The full-width card presenting the Featured Coin: why it is featured, since
 * when, the same live stats as a Coin Card, and the Candle chart of the move
 * that made it featured.
 */
export function FeaturedCard({
  card: { coin, data, featuredSince, chart },
  candleInterval,
  onCandleIntervalChange,
}: {
  card: FeaturedCardView;
  candleInterval: CandleInterval;
  onCandleIntervalChange: (interval: CandleInterval) => void;
}) {
  const stats = data.state === "present" ? data.stats : null;
  const change = changeClassName(data);

  return (
    <section
      aria-label="Featured Card"
      // Named so a Featured Card swap crossfades it (globals.css).
      style={{ viewTransitionName: "featured-card" }}
      className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-5 sm:min-h-[28rem] sm:p-6 lg:min-h-[36rem]"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <CoinLogo coin={coin} className="size-12" />
        <CoinHeading
          coin={coin}
          className="flex items-baseline gap-2"
          nameClassName="text-2xl font-semibold tracking-tight"
          tickerClassName="font-mono text-sm text-muted"
        />
        <p className="flex items-center gap-2 text-sm font-medium tabular-nums">
          <span className="rounded-full bg-surface-raised px-2.5 py-0.5 text-xs font-semibold tracking-wide uppercase">
            Featured
          </span>
          <span data-testid="featured-change" className={`h-5 leading-5 ${change}`}>
            <StatValue data={data} skeleton="w-14">
              {stats?.change}
            </StatValue>
          </span>
        </p>
        <p className="w-full text-xs text-muted tabular-nums sm:ml-auto sm:w-auto">
          Featured since <LocalTime epochMs={featuredSince} />
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 tabular-nums sm:grid-cols-[auto_auto_auto_auto] sm:justify-start lg:gap-x-10">
        <Stat
          label="Price"
          data={data}
          skeleton="w-48"
          className="col-span-2 flex flex-col gap-1 sm:col-span-4"
          valueClassName="h-10 text-4xl leading-10 font-semibold tracking-tight"
        >
          {stats?.price} <QuoteAsset />
        </Stat>
        <Stat
          label="24h Change"
          data={data}
          skeleton="w-14"
          valueClassName={`h-5 leading-5 font-medium ${change}`}
        >
          {stats?.change}
        </Stat>
        <Stat
          label="24h High"
          data={data}
          skeleton="w-20"
          valueClassName="h-5 leading-5"
        >
          {stats?.high}
        </Stat>
        <Stat
          label="24h Low"
          data={data}
          skeleton="w-20"
          valueClassName="h-5 leading-5"
        >
          {stats?.low}
        </Stat>
        <Stat
          label="24h Volume"
          data={data}
          skeleton="w-20"
          valueClassName="h-5 leading-5"
        >
          {stats?.volume} <QuoteAsset />
        </Stat>
      </dl>

      <div className="flex flex-1 flex-col gap-3">
        <CandleIntervalSelector
          interval={candleInterval}
          onChange={onCandleIntervalChange}
        />
        {chart.state === "present" ? (
          // A new coin or interval starts a new chart, fitted to its 24 hours.
          <CandleChart
            key={`${coin.ticker}-${candleInterval}`}
            coinName={coin.name}
            interval={candleInterval}
            candles={chart.candles}
          />
        ) : chart.state === "loading" ? (
          <ChartLoading />
        ) : (
          <ChartUnavailable />
        )}
      </div>
    </section>
  );
}
