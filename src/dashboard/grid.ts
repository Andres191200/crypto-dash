import type { Stats24h } from "@/dashboard/binance-message";
import type { Clock } from "@/dashboard/clock";
import type { TrackedCoin } from "@/tracked-coins";

/** What the grid can be sorted by, besides Default Order. */
export type SortCriterion = "change" | "name" | "volume";

/** A sort direction; ascending Name is A–Z. */
export type SortDirection = "asc" | "desc";

/**
 * The visitor's query on the grid, as it lives in the URL. It never affects
 * the Featured Card.
 */
export type GridQuery = {
  /** Text to find, case-insensitive, anywhere in a coin's ticker or name. */
  search: string;
} & (
  | { sort: "default"; direction: null }
  | { sort: SortCriterion; direction: SortDirection }
);

/** No query: every Coin Card, in Default Order. */
export const defaultGridQuery: GridQuery = {
  search: "",
  sort: "default",
  direction: null,
};

/** Whether two queries ask for the same grid. */
export function sameGridQuery(a: GridQuery, b: GridQuery): boolean {
  return (Object.keys(a) as (keyof GridQuery)[]).every(
    (key) => a[key] === b[key],
  );
}

/**
 * Whether a coin matches a search, case-insensitive, anywhere in its ticker
 * or name. The grid and the Coin Page's search both find coins this way.
 */
export function matches(coin: TrackedCoin, search: string): boolean {
  const text = search.toLowerCase();
  return (
    coin.ticker.toLowerCase().includes(text) ||
    coin.name.toLowerCase().includes(text)
  );
}

/** What a search that matches no coin says, on the grid and the Coin Page. */
export const NO_COINS_MATCH = "No coins match";

/**
 * Explains an empty grid, so a search that found only the Featured Coin
 * never reads as the coin not existing; `null` when the grid has cards.
 */
export function emptyGridMessage(
  cardCount: number,
  featuredCoin: TrackedCoin | undefined,
  query: GridQuery,
): string | null {
  if (cardCount > 0) return null;
  if (featuredCoin && matches(featuredCoin, query.search)) {
    return `${featuredCoin.ticker} is featured above`;
  }
  return NO_COINS_MATCH;
}

/**
 * Sorted by a live value, the grid re-sorts on its own at most this often
 * and holds its order in between, so cards don't jump while being read.
 */
const RESORT_EVERY_MS = 60_000;
/**
 * Sorted by a live value while some coins had no data yet, e.g. a shared
 * link opened without an evaluation, the grid re-sorts this soon after
 * they first get data, as @ticker brings it within about a second.
 */
const SETTLE_AFTER_MS = 1_000;

/**
 * The grid's order: every Tracked Coin, the Featured Coin included so it
 * keeps its place for when it returns to the grid, in the order of the
 * visitor's sort. A query change sorts at once; a live sort then holds its
 * order between re-sorts.
 */
export type GridOrder = {
  coins(): readonly TrackedCoin[];
  query(): GridQuery;
  /** Applies the query, sorting at once; returns whether it changed. */
  setQuery(query: GridQuery): boolean;
  /** Some coin's 24h stats may have arrived for the first time. */
  noticeData(): void;
  /** Re-sorts if one is due; returns whether the order changed. */
  tick(): boolean;
  /** When the grid next re-sorts on its own; `null` if it never does. */
  nextTickAt(): number | null;
};

export function createGridOrder({
  coins,
  clock,
  query: initialQuery,
  statsOf,
}: {
  /** The Tracked Coins, in Default Order. */
  coins: readonly TrackedCoin[];
  clock: Clock;
  query: GridQuery;
  /** A coin's latest 24h stats, to sort by. */
  statsOf: (coin: TrackedCoin) => Stats24h | undefined;
}): GridOrder {
  let query = initialQuery;
  /** Every Tracked Coin in the grid's current order, held between sorts. */
  let order = sorted();
  /** When `order` was last sorted. */
  let sortedAt = clock.now();
  /**
   * The coins that had no value to sort by when `order` was sorted by a
   * live criterion, and so went last.
   */
  let sortedWithoutData = coinsWithoutSortValue();
  /**
   * Whether one of those has data now: the order is not settled, so it
   * re-sorts soon rather than holding for the full minute.
   */
  let unsettled = false;

  /** Sorts the grid afresh; returns whether its order changed. */
  function resort(): boolean {
    const next = sorted();
    sortedAt = clock.now();
    sortedWithoutData = coinsWithoutSortValue();
    unsettled = false;
    if (next.every((coin, i) => coin === order[i])) return false;
    order = next;
    return true;
  }

  function resortAt(): number | null {
    if (!sortsByLiveValue()) return null;
    return sortedAt + (unsettled ? SETTLE_AFTER_MS : RESORT_EVERY_MS);
  }

  function sortsByLiveValue(): boolean {
    return query.sort === "change" || query.sort === "volume";
  }

  /** The coins with no value yet for a live sort to sort by. */
  function coinsWithoutSortValue(): TrackedCoin[] {
    return sortsByLiveValue() ? coins.filter((coin) => !statsOf(coin)) : [];
  }

  /**
   * The coins in the order of the visitor's sort. Ties keep Default Order,
   * and coins with no data to sort by yet go last.
   */
  function sorted(): TrackedCoin[] {
    if (query.sort === "default") return [...coins];
    const { sort, direction } = query;
    const sign = direction === "asc" ? 1 : -1;
    const value = (coin: TrackedCoin): number | undefined => {
      const stats = statsOf(coin);
      return sort === "change" ? stats?.changePercent : stats?.quoteVolume;
    };
    // `sort` is stable, so ties keep the order they came in.
    return [...coins].sort((a, b) => {
      if (sort === "name") return sign * a.name.localeCompare(b.name, "en");
      const [x, y] = [value(a), value(b)];
      if (x === undefined || y === undefined) {
        return Number(x === undefined) - Number(y === undefined);
      }
      return sign * (x - y);
    });
  }

  return {
    coins: () => order,
    query: () => query,
    setQuery(next) {
      if (sameGridQuery(query, next)) return false;
      query = next;
      resort();
      return true;
    },
    noticeData() {
      if (sortedWithoutData.some((coin) => statsOf(coin))) unsettled = true;
    },
    tick() {
      const due = resortAt();
      return due !== null && clock.now() >= due && resort();
    },
    nextTickAt: resortAt,
  };
}
