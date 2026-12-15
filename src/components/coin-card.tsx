import Link from "next/link";
import type { ReactNode } from "react";
import { coinPagePath } from "@/coin-page/coin-page-address";
import { Skeleton } from "@/components/skeleton";
import type { CardData, CoinCardView, CoinStats } from "@/dashboard/dashboard-model";
import { QUOTE_ASSET, type TrackedCoin } from "@/tracked-coins";

const changeColor: Record<CoinStats["direction"], string> = {
  up: "text-up",
  down: "text-down",
  flat: "text-muted",
};

/**
 * A Coin Card price's type size, a step smaller for each longer magnitude,
 * so a six- or seven-digit price still fits beside the 24h Change. A price
 * keeps its length while it ticks (`formatPrice`), so its size holds too.
 */
function cardPriceSize(price: string | undefined): string {
  const length = price?.length ?? 0;
  if (length >= 12) return "text-sm";
  if (length >= 10) return "text-base";
  if (length >= 9) return "text-lg";
  return "text-xl";
}

/** The colour of a change, such as a card's 24h Change: green up, red down. */
export function changeClassName(
  data:
    | { state: "loading" | "missing" }
    | { state: "present"; stats: Pick<CoinStats, "direction"> },
): string {
  return data.state === "present" ? changeColor[data.stats.direction] : "";
}

/**
 * The compact card showing one Tracked Coin's 24-hour stats. The whole card
 * links to the coin's Coin Page: its heading is the link, stretched over
 * the card, so the link's name is the coin's rather than every stat's.
 * Hover and keyboard focus shift the card's border to Fog Gray, and focus
 * adds the soft ring, as on the controls.
 */
export function CoinCard({ card: { coin, data } }: { card: CoinCardView }) {
  const stats = data.state === "present" ? data.stats : null;

  return (
    <article className="relative flex h-full flex-col gap-4 rounded-xl border border-border bg-surface p-4 has-[a:hover]:border-muted has-[a:focus-visible]:border-muted has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-muted/30">
      <div className="flex items-center gap-3">
        <CoinLogo coin={coin} className="size-8" />
        <CoinHeading
          coin={coin}
          href={coinPagePath(coin.ticker)}
          className="flex min-w-0 flex-1 items-baseline gap-2"
          nameClassName="truncate font-medium"
          tickerClassName="ml-auto font-mono text-xs text-muted"
        />
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm tabular-nums">
        {/* Price and 24h Change share a subgrid, so their labels share a
            line and their values a baseline, whatever size the price is. */}
        <div className="col-span-2 grid grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto] gap-x-3 gap-y-1">
          <Stat
            label="Price"
            data={data}
            skeleton="w-28"
            className="row-span-2 grid grid-rows-subgrid items-baseline"
            valueClassName={`h-7 leading-7 font-medium whitespace-nowrap ${cardPriceSize(stats?.price)}`}
          >
            {stats?.price} <QuoteAsset />
          </Stat>
          <Stat
            label="24h Change"
            data={data}
            skeleton="w-14"
            className="row-span-2 grid grid-rows-subgrid items-baseline justify-items-end"
            valueClassName={`h-5 leading-5 font-medium whitespace-nowrap ${changeClassName(data)}`}
          >
            {stats?.change}
          </Stat>
        </div>
        <Stat
          label="24h High"
          data={data}
          skeleton="w-20"
          valueClassName="h-4 leading-4 whitespace-nowrap"
        >
          {stats?.high}
        </Stat>
        <Stat
          label="24h Low"
          data={data}
          skeleton="w-20"
          valueClassName="h-4 leading-4 whitespace-nowrap"
        >
          {stats?.low}
        </Stat>
        <Stat
          label="24h Volume"
          data={data}
          skeleton="w-20"
          className="col-span-2 flex items-center justify-between gap-1"
          valueClassName="h-4 leading-4 whitespace-nowrap"
        >
          {stats?.volume} <QuoteAsset />
        </Stat>
      </dl>
    </article>
  );
}

/**
 * A Tracked Coin's branded logo, sized by `className`. It is decorative:
 * the coin's name is always beside it.
 */
export function CoinLogo({
  coin,
  className,
}: {
  coin: TrackedCoin;
  className: string;
}) {
  return (
    <span
      aria-hidden
      data-testid="coin-logo"
      className={`shrink-0 [&>svg]:size-full ${className}`}
      // Trusted markup from @web3icons/core, bundled at build time.
      dangerouslySetInnerHTML={{ __html: coin.logo }}
    />
  );
}

/**
 * A card's or page's heading: the coin's name and ticker, e.g. "Solana
 * SOL". With `href` the heading is a link stretched over its nearest
 * positioned ancestor, such as its card.
 */
export function CoinHeading({
  coin,
  level = 2,
  href,
  className,
  nameClassName,
  tickerClassName,
}: {
  coin: TrackedCoin;
  /** The heading's level: 2 on a card, 1 on the coin's own page. */
  level?: 1 | 2;
  href?: string;
  className: string;
  nameClassName: string;
  tickerClassName: string;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  const content = (
    <>
      <span className={nameClassName}>{coin.name}</span>{" "}
      <span className={tickerClassName}>{coin.ticker}</span>
    </>
  );
  if (!href) return <Heading className={className}>{content}</Heading>;
  return (
    <Heading className="flex min-w-0 flex-1">
      <Link
        href={href}
        className={`${className} after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none`}
      >
        {content}
      </Link>
    </Heading>
  );
}

/** One labelled stat of a card, in a `<dl>`. */
export function Stat({
  label,
  data,
  skeleton,
  className = "flex flex-col gap-1",
  valueClassName,
  children,
}: {
  label: string;
  /** Only whether the stat is loading, missing or present matters here. */
  data: { state: CardData["state"] };
  /** The skeleton's width, sized like the value it stands in for. */
  skeleton: string;
  className?: string;
  valueClassName: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={valueClassName}>
        <StatValue data={data} skeleton={skeleton}>
          {children}
        </StatValue>
      </dd>
    </div>
  );
}

/** One stat: a skeleton while loading, "—" when missing, else the value. */
export function StatValue({
  data,
  skeleton,
  children,
}: {
  /** Only whether the stat is loading, missing or present matters here. */
  data: { state: CardData["state"] };
  /** The skeleton's width, sized like the value it stands in for. */
  skeleton: string;
  children: ReactNode;
}) {
  switch (data.state) {
    case "loading":
      return <Skeleton className={`h-full ${skeleton}`} />;
    case "missing":
      return (
        <span className="text-muted">
          <span aria-hidden>—</span>
          <span className="sr-only">No data</span>
        </span>
      );
    case "present":
      return children;
  }
}

export function QuoteAsset() {
  return <span className="text-xs font-normal text-muted">{QUOTE_ASSET}</span>;
}
