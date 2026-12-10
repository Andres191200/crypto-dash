import { Skeleton } from "@/components/skeleton";
import type { TrackedCoin } from "@/tracked-coins";

const secondaryStats = ["24h High", "24h Low", "24h Volume"] as const;

/** The compact card showing one Tracked Coin's 24-hour stats. */
export function CoinCard({ coin }: { coin: TrackedCoin }) {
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

      <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
        <div className="col-span-2 flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted">Price</dt>
            <dd>
              <Skeleton className="h-7 w-28" />
            </dd>
          </div>
          <div className="flex flex-col items-end gap-1">
            <dt className="text-xs text-muted">24h Change</dt>
            <dd>
              <Skeleton className="h-5 w-14" />
            </dd>
          </div>
        </div>
        {secondaryStats.map((stat) => (
          <div
            key={stat}
            className="flex flex-col gap-1 last:col-span-2 last:flex-row last:items-center last:justify-between"
          >
            <dt className="text-xs text-muted">{stat}</dt>
            <dd>
              <Skeleton className="h-4 w-20" />
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
