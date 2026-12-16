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
    <article className="@container relative flex h-full flex-col gap-3 rounded-xl border border-border bg-surface p-4 has-[a:hover]:border-muted has-[a:focus-visible]:border-muted has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-muted/30 sm:gap-4">
      <div className="flex items-center gap-3">
        <CoinLogo coin={coin} className="size-8" />
        <CoinHeading
          coin={coin}
          href={coinPagePath(coin.ticker)}
          className="flex min-w-0 flex-1 items-baseline gap-2"
          nameClassName="truncate font-medium"
          tickerClassName="shrink-0 font-mono text-xs text-muted"
        />
      </div>

      {/* Under 640px the cards stack in one column, so each card is
          compact and no stat is dropped: price and 24h Change share one
          baseline with no label row, and High, Low and Volume run in one
          quiet line of short labels, wrapping only on the narrowest
          phones. Every label keeps its full text for a screen reader. */}
      <dl className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm tabular-nums sm:grid sm:grid-cols-2 sm:gap-y-3">
        {/* Price and 24h Change share a subgrid, so their labels share a
            line and their values a baseline. The price's size follows the
            card's width, not the price's length, so every card in a row
            sets its price alike: 16px in the narrowest cards, 18px, then
            the Title's 20px once a 100,000.00 price fits. The "24h Change"
            label hangs left over the label row, so the change's column is
            only as wide as its value and the price keeps the rest. */}
        <div className="mb-1 flex basis-full items-baseline justify-between gap-3 sm:col-span-2 sm:mb-0 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:grid-rows-[auto_auto] sm:gap-y-1">
          <Stat
            label={<span className="max-sm:sr-only">Price</span>}
            data={data}
            skeleton={valueSkeleton}
            className="min-w-0 sm:row-span-2 sm:grid sm:grid-rows-subgrid sm:items-baseline"
            valueClassName="h-7 leading-7 font-medium whitespace-nowrap text-base @min-[13rem]:text-lg @min-[14rem]:text-xl"
            unit
          >
            {stats?.price}
          </Stat>
          <Stat
            label={
              // One span, so the hanging label's flex keeps the space.
              <span>
                24h<span className="max-sm:sr-only"> Change</span>
              </span>
            }
            data={data}
            skeleton="w-14"
            className="flex shrink-0 items-baseline gap-x-1.5 sm:row-span-2 sm:grid sm:grid-rows-subgrid sm:justify-items-end sm:gap-x-0 sm:[&>dt]:flex sm:[&>dt]:w-0 sm:[&>dt]:justify-end sm:[&>dt]:whitespace-nowrap"
            valueClassName={`h-5 leading-5 font-medium whitespace-nowrap ${changeClassName(data)}`}
            change
          >
            {stats?.change}
          </Stat>
        </div>
        <Stat
          label={<ShortLabel short="H" rest="igh" />}
          data={data}
          skeleton={valueSkeleton}
          className={compactStat}
          valueClassName={compactValue}
        >
          {stats?.high}
        </Stat>
        {/* The right column shares one edge: 24h Change, 24h Low and the
            Volume footer's value all end at the card's content edge. */}
        <Stat
          label={<ShortLabel short="L" rest="ow" />}
          data={data}
          skeleton={valueSkeleton}
          className={`${compactStat} sm:items-end`}
          valueClassName={compactValue}
        >
          {stats?.low}
        </Stat>
        <Stat
          label={<ShortLabel short="Vol" rest="ume" />}
          data={data}
          skeleton={valueSkeleton}
          className="flex items-baseline gap-1 sm:col-span-2 sm:items-center sm:justify-between sm:border-t sm:border-border sm:pt-3"
          valueClassName={compactValue}
          unit
        >
          {stats?.volume}
        </Stat>
      </dl>
    </article>
  );
}

/**
 * The skeleton of a card's price, High, Low or Volume: as wide as a
 * typical value of six figures, such as 431.39 or 224.4M (measured at
 * 3.3em in Geist's tabular figures). It is set in `em`, so it follows the
 * value's own type size, which changes with the card's width and the
 * breakpoint, and the value arrives in about the space its skeleton held.
 */
const valueSkeleton = "w-[3.25em]";

/** A High, Low or Volume stat: a column from 640px, inline under it. */
const compactStat = "flex items-baseline gap-1 sm:flex-col";
const compactValue = "h-5 leading-5 whitespace-nowrap text-xs sm:text-sm";

/**
 * A Coin Card's 24h stat label, e.g. "24h High", shortened to "H" under
 * 640px. The rest stays for a screen reader, so the label is whole.
 */
function ShortLabel({ short, rest }: { short: string; rest: string }) {
  return (
    <>
      <span className="max-sm:sr-only">24h </span>
      {short}
      <span className="max-sm:sr-only">{rest}</span>
    </>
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

/**
 * One labelled stat of a card, in a `<dl>`. With `unit`, the Quote Asset
 * follows the value.
 */
export function Stat({
  label,
  data,
  skeleton,
  className = "flex flex-col gap-1",
  valueClassName,
  unit = false,
  change = false,
  children,
}: {
  /** The label: its text is the stat's whole name, e.g. "24h High". */
  label: ReactNode;
  /** Only whether the stat is loading, missing or present matters here. */
  data: { state: CardData["state"] };
  /** The skeleton's width, sized like the value it stands in for. */
  skeleton: string;
  className?: string;
  valueClassName: string;
  /** Whether the value is followed by the Quote Asset, e.g. "USDT". */
  unit?: boolean;
  /** Whether the value is a change, which dims less while stale. */
  change?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={valueClassName}>
        <StatValue data={data} skeleton={skeleton} unit={unit} change={change}>
          {children}
        </StatValue>
      </dd>
    </div>
  );
}

/**
 * While the feed is not Live (`PageLayout`'s `data-stale`), a value dims,
 * and nothing else does: its label and unit stay whole, so they keep their
 * 4.5:1. A value is 60% opaque (75% while first Connecting), 6:1 on its
 * card. A change dims only to 85%, the least at which every direction
 * still passes: Signal Coral 4.7:1, a flat Fog Gray change 4.5:1. State
 * indication: an opacity-only transition, so it stays on the compositor and
 * is kept under reduced motion.
 */
const staleValue =
  "transition-opacity duration-200 ease-[ease] group-data-[stale=connecting]/feed:opacity-75 group-data-[stale=lost]/feed:opacity-60";
const staleChange =
  "transition-opacity duration-200 ease-[ease] group-data-[stale]/feed:opacity-85";

/**
 * One stat: a skeleton while loading, "—" when missing, else the value,
 * dimmed while stale.
 */
export function StatValue({
  data,
  skeleton,
  unit = false,
  change = false,
  children,
}: {
  /** Only whether the stat is loading, missing or present matters here. */
  data: { state: CardData["state"] };
  /** The skeleton's width, sized like the value it stands in for. */
  skeleton: string;
  /** Whether the value is followed by the Quote Asset, e.g. "USDT". */
  unit?: boolean;
  /** Whether the value is a change, which dims less while stale. */
  change?: boolean;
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
      return (
        <>
          <span data-stale-value className={change ? staleChange : staleValue}>
            {children}
          </span>
          {unit && (
            <>
              {" "}
              <QuoteAsset />
            </>
          )}
        </>
      );
  }
}

function QuoteAsset() {
  return <span className="text-xs font-normal text-muted">{QUOTE_ASSET}</span>;
}
