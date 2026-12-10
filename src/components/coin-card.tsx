import type { ReactNode } from "react";
import { Skeleton } from "@/components/skeleton";
import type { CardData, CoinCardView, CoinStats } from "@/dashboard/dashboard-model";
import { QUOTE_ASSET } from "@/tracked-coins";

export const changeColor: Record<CoinStats["direction"], string> = {
  up: "text-up",
  down: "text-down",
  flat: "text-muted",
};

/** The compact card showing one Tracked Coin's 24-hour stats. */
export function CoinCard({ card: { coin, data } }: { card: CoinCardView }) {
  const stats = data.state === "present" ? data.stats : null;

  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        <span
          role="img"
          aria-label={`${coin.name} logo`}
          className="size-8 shrink-0 [&>svg]:size-full"
          // Trusted markup from @web3icons/core, bundled at build time.
          dangerouslySetInnerHTML={{ __html: coin.logo }}
        />
        <h2 className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate font-medium">{coin.name}</span>{" "}
          <span className="ml-auto font-mono text-xs text-muted">
            {coin.ticker}
          </span>
        </h2>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm tabular-nums">
        <div className="col-span-2 flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-xs text-muted">Price</dt>
            <dd className="h-7 text-xl leading-7 font-medium">
              <StatValue data={data} skeleton="w-28">
                {stats?.price} <QuoteAsset />
              </StatValue>
            </dd>
          </div>
          <div className="flex flex-col items-end gap-1">
            <dt className="text-xs text-muted">24h Change</dt>
            <dd
              className={`h-5 leading-5 font-medium ${stats ? changeColor[stats.direction] : ""}`}
            >
              <StatValue data={data} skeleton="w-14">
                {stats?.change}
              </StatValue>
            </dd>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted">24h High</dt>
          <dd className="h-4 leading-4">
            <StatValue data={data} skeleton="w-20">
              {stats?.high}
            </StatValue>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted">24h Low</dt>
          <dd className="h-4 leading-4">
            <StatValue data={data} skeleton="w-20">
              {stats?.low}
            </StatValue>
          </dd>
        </div>
        <div className="col-span-2 flex items-center justify-between gap-1">
          <dt className="text-xs text-muted">24h Volume</dt>
          <dd className="h-4 leading-4">
            <StatValue data={data} skeleton="w-20">
              {stats?.volume} <QuoteAsset />
            </StatValue>
          </dd>
        </div>
      </dl>
    </article>
  );
}

/** One stat: a skeleton while loading, "—" when missing, else the value. */
export function StatValue({
  data,
  skeleton,
  children,
}: {
  data: CardData;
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
