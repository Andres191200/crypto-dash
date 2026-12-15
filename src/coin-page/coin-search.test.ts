import { describe, expect, test } from "vitest";
import { coinPageHref } from "@/coin-page/coin-page-address";
import {
  nextCoinSearch,
  startCoinSearch,
  type CoinSearch,
  type CoinSearchEvent,
} from "@/coin-page/coin-search";
import { trackedCoins, type Ticker } from "@/tracked-coins";

/** The tickers the search's list holds, in order. */
function resultTickers(search: CoinSearch): Ticker[] {
  return search.results.map((result) => result.coin.ticker);
}

/** The ticker of the result the keyboard is on, if any. */
function activeTicker(search: CoinSearch): Ticker | null {
  return search.active === null
    ? null
    : search.results[search.active].coin.ticker;
}

/** The Coin Page's search on `ticker`'s page, after `events`. */
function searchOn(ticker: Ticker, ...events: CoinSearchEvent[]): CoinSearch {
  return events.reduce(nextCoinSearch, startCoinSearch(trackedCoins, ticker));
}

describe("the Coin Page's search", () => {
  test("shows the current coin on load, with its list closed", () => {
    const search = searchOn("SOL");

    expect(search.text).toBe("Solana (SOL)");
    expect(search.open).toBe(false);
  });

  test("typing opens the list on the coins whose ticker matches", () => {
    const search = searchOn("SOL", { type: "type", text: "eth" });

    expect(search.text).toBe("eth");
    expect(search.open).toBe(true);
    expect(resultTickers(search)).toEqual(["ETH"]);
  });

  test("matches names too, ignoring case, anywhere in the ticker or name, as the grid does", () => {
    expect(resultTickers(searchOn("SOL", { type: "type", text: "COIN" }))).toEqual(
      ["BTC", "DOGE", "LTC"],
    );
    expect(resultTickers(searchOn("SOL", { type: "type", text: "tH" }))).toEqual(
      ["ETH"],
    );
  });

  test("opened before typing, lists every Tracked Coin with the current one marked and active", () => {
    const search = searchOn("SOL", { type: "open" });

    expect(search.open).toBe(true);
    expect(search.text).toBe("Solana (SOL)");
    expect(resultTickers(search)).toEqual(trackedCoins.map((c) => c.ticker));
    expect(
      search.results.filter((r) => r.current).map((r) => r.coin.ticker),
    ).toEqual(["SOL"]);
    expect(activeTicker(search)).toBe("SOL");
  });

  test("marks the current coin among the matches", () => {
    const search = searchOn("SOL", { type: "type", text: "o" });

    expect(
      search.results.map((r) => [r.coin.ticker, r.current] as const),
    ).toContainEqual(["SOL", true]);
    expect(search.results.filter((r) => r.current)).toHaveLength(1);
  });

  test("says “No coins match” when nothing does, with no result active", () => {
    const search = searchOn("SOL", { type: "type", text: "pepe" });

    expect(search.open).toBe(true);
    expect(search.results).toEqual([]);
    expect(search.emptyMessage).toBe("No coins match");
    expect(search.active).toBeNull();
  });

  test("↓ opens the list on the current coin; ↓ and ↑ then move, stopping at either end", () => {
    const down = { type: "key", key: "ArrowDown" } as const;
    const up = { type: "key", key: "ArrowUp" } as const;

    expect(activeTicker(searchOn("SOL", down))).toBe("SOL");
    expect(activeTicker(searchOn("SOL", down, down))).toBe("XRP");
    expect(activeTicker(searchOn("SOL", down, up))).toBe("BNB");
    expect(activeTicker(searchOn("BTC", down, up, up))).toBe("BTC");
    expect(activeTicker(searchOn("UNI", down, down))).toBe("UNI");
    expect(
      activeTicker(searchOn("SOL", { type: "type", text: "coin" }, down)),
    ).toBe("DOGE");
  });

  test("the pointer makes the result it is on the active one", () => {
    const search = searchOn(
      "SOL",
      { type: "type", text: "coin" },
      { type: "highlight", index: 2 },
    );

    expect(activeTicker(search)).toBe("LTC");
  });

  test("Enter picks the active result: the list closes and the search goes to that coin", () => {
    const search = searchOn(
      "SOL",
      { type: "type", text: "eth" },
      { type: "key", key: "Enter" },
    );

    expect(search.goTo?.ticker).toBe("ETH");
    expect(search.open).toBe(false);
    expect(search.text).toBe("Ethereum (ETH)");
  });

  test("clicking a result picks it", () => {
    const search = searchOn(
      "SOL",
      { type: "type", text: "coin" },
      { type: "pick", index: 1 },
    );

    expect(search.goTo?.ticker).toBe("DOGE");
  });

  test("picking the current coin goes nowhere and shows it again", () => {
    const search = searchOn(
      "SOL",
      { type: "type", text: "sol" },
      { type: "key", key: "Enter" },
    );

    expect(search.goTo).toBeNull();
    expect(search.open).toBe(false);
    expect(search.text).toBe("Solana (SOL)");
  });

  test("Enter with no match, or with the list closed, picks nothing", () => {
    const enter = { type: "key", key: "Enter" } as const;

    expect(searchOn("SOL", { type: "type", text: "pepe" }, enter).goTo).toBe(
      null,
    );
    expect(searchOn("SOL", enter).goTo).toBeNull();
  });

  test("goes to the picked coin only once: the next event clears it", () => {
    const search = searchOn(
      "SOL",
      { type: "type", text: "eth" },
      { type: "key", key: "Enter" },
      { type: "key", key: "ArrowDown" },
    );

    expect(search.goTo).toBeNull();
  });

  test("Escape closes the list and restores the current coin", () => {
    const search = searchOn(
      "SOL",
      { type: "type", text: "eth" },
      { type: "key", key: "Escape" },
    );

    expect(search.open).toBe(false);
    expect(search.text).toBe("Solana (SOL)");
    expect(search.goTo).toBeNull();
  });

  test("leaving the box closes the list and restores the current coin", () => {
    const search = searchOn("SOL", { type: "type", text: "pe" }, {
      type: "leave",
    });

    expect(search.open).toBe(false);
    expect(search.text).toBe("Solana (SOL)");
  });

  test("has no empty message while some coin matches", () => {
    expect(searchOn("SOL", { type: "type", text: "eth" }).emptyMessage).toBe(
      null,
    );
  });
});

describe("the Coin Page a picked coin opens", () => {
  test("keeps the Chart Range", () => {
    expect(coinPageHref("ETH", "7d")).toBe("/coins/eth?range=7d");
    expect(coinPageHref("DOGE", "1y")).toBe("/coins/doge?range=1y");
  });

  test("leaves out the default 1D, as the Coin Page's own URL does", () => {
    expect(coinPageHref("ETH", "1d")).toBe("/coins/eth");
  });
});
