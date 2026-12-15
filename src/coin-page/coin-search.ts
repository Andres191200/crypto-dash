import { movedActive } from "@/components/ui/dropdown-navigation";
import { matches, NO_COINS_MATCH } from "@/dashboard/grid";
import type { Ticker, TrackedCoin } from "@/tracked-coins";

/** One coin in the search's list. */
export type CoinSearchResult = {
  coin: TrackedCoin;
  /** Whether it is the coin whose Coin Page this is. */
  current: boolean;
};

/** The Coin Page's search: what its box shows and its list holds. */
export type CoinSearch = {
  /** The box's text: the current coin, e.g. "Solana (SOL)", or a search. */
  text: string;
  /** Whether the list of coins is showing. */
  open: boolean;
  /** The Tracked Coins that match the search, in Default Order. */
  results: readonly CoinSearchResult[];
  /** The index of the result the keyboard or pointer is on, if any. */
  active: number | null;
  /** What the list says when no coin matches; `null` while some do. */
  emptyMessage: string | null;
  /**
   * The coin the visitor just picked, whose Coin Page to go to; `null`
   * again after the next event.
   */
  goTo: TrackedCoin | null;
  coins: readonly TrackedCoin[];
  current: TrackedCoin;
};

/** Something the visitor did to the search. */
export type CoinSearchEvent =
  /** Opened the list without typing, e.g. by clicking the box. */
  | { type: "open" }
  | { type: "type"; text: string }
  /** Pressed a key in the box, e.g. "ArrowDown", by its `KeyboardEvent.key`. */
  | { type: "key"; key: string }
  /** Moved the pointer onto the result at `index`. */
  | { type: "highlight"; index: number }
  /** Clicked the result at `index`. */
  | { type: "pick"; index: number }
  /** Moved focus out of the box. */
  | { type: "leave" };

/** How the box names a coin, e.g. "Solana (SOL)". */
function coinLabel(coin: TrackedCoin): string {
  return `${coin.name} (${coin.ticker})`;
}

/** The search on `current`'s Coin Page, as it loads. */
export function startCoinSearch(
  coins: readonly TrackedCoin[],
  current: Ticker,
): CoinSearch {
  const coin = coins.find((candidate) => candidate.ticker === current);
  if (!coin) throw new Error(`${current} is not a Tracked Coin`);
  return showingCurrent({
    text: "",
    open: false,
    results: [],
    active: null,
    emptyMessage: null,
    goTo: null,
    coins,
    current: coin,
  });
}

/** The search closed, showing the current coin again. */
function showingCurrent(search: CoinSearch): CoinSearch {
  return {
    ...search,
    text: coinLabel(search.current),
    open: false,
    results: [],
    active: null,
    emptyMessage: null,
  };
}

/** The search after the visitor's `event`. */
export function nextCoinSearch(
  previous: CoinSearch,
  event: CoinSearchEvent,
): CoinSearch {
  const search = { ...previous, goTo: null };
  switch (event.type) {
    case "open":
      // Every coin, from the current one.
      return listing(search, "", (results) =>
        results.findIndex((result) => result.current),
      );
    case "type":
      // The matches, from the first, so Enter takes the best guess.
      return listing({ ...search, text: event.text }, event.text, () => 0);
    case "highlight":
      return { ...search, active: event.index };
    case "pick":
      return picked(search, event.index);
    case "leave":
      return showingCurrent(search);
    case "key":
      return pressed(search, event.key);
  }
}

/**
 * The search once the visitor picked the result at `index`: closed, and
 * going to that coin, unless it is the current one.
 */
function picked(search: CoinSearch, index: number): CoinSearch {
  const { coin, current } = search.results[index];
  if (current) return showingCurrent(search);
  return { ...showingCurrent(search), text: coinLabel(coin), goTo: coin };
}

/** The search after the visitor pressed `key` in its box. */
function pressed(search: CoinSearch, key: string): CoinSearch {
  if (key === "Escape") return showingCurrent(search);
  if (!search.open) {
    const opens = key === "ArrowDown" || key === "ArrowUp";
    return opens ? nextCoinSearch(search, { type: "open" }) : search;
  }
  const { active, results } = search;
  if (active === null) return search;
  switch (key) {
    case "ArrowDown":
    case "ArrowUp":
      return { ...search, active: movedActive(key, active, results.length) };
    case "Enter":
      return picked(search, active);
    default:
      return search;
  }
}

/** The search with its list open on the coins matching `text`. */
function listing(
  search: CoinSearch,
  text: string,
  activeOf: (results: readonly CoinSearchResult[]) => number,
): CoinSearch {
  const results = search.coins
    .filter((coin) => matches(coin, text))
    .map((coin) => ({ coin, current: coin === search.current }));
  return {
    ...search,
    open: true,
    results,
    active: results.length > 0 ? activeOf(results) : null,
    emptyMessage: results.length > 0 ? null : NO_COINS_MATCH,
  };
}
