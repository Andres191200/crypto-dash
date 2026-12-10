import { describe, expect, test } from "vitest";
import {
  createDashboardModel,
  defaultGridQuery,
  type DashboardModel,
  type Evaluation,
} from "@/dashboard/dashboard-model";
import { trackedCoins, type Ticker } from "@/tracked-coins";

/** 12:04:00 UTC on 2026-12-10, when the server evaluated. */
const EVALUATED_AT = Date.UTC(2026, 11, 10, 12, 4);

/** An evaluation that featured SOL, up 7.81% on the day. */
const solFeatured: Evaluation = {
  featured: "SOL",
  evaluatedAt: EVALUATED_AT,
  tickers: {
    SOLUSDT: {
      lastPrice: 142.37,
      changePercent: 7.81,
      high: 144.1,
      low: 131.02,
      quoteVolume: 1180543210.55,
    },
  },
  candles: null,
};

function newDashboard(evaluation: Evaluation | null = null) {
  return createDashboardModel({
    coins: trackedCoins,
    clock: { now: () => EVALUATED_AT + 2_000 },
    evaluation,
  });
}

function gridTickers(model: DashboardModel): Ticker[] {
  return model.view().grid.cards.map((card) => card.coin.ticker);
}

describe("searching the grid", () => {
  test("a search by ticker keeps only the matching Coin Cards", () => {
    const model = newDashboard();

    model.setQuery({ ...defaultGridQuery, search: "sol" });

    expect(gridTickers(model)).toEqual(["SOL"]);
  });

  test("a search by name finds the coin too", () => {
    const model = newDashboard();

    model.setQuery({ ...defaultGridQuery, search: "solana" });

    expect(gridTickers(model)).toEqual(["SOL"]);
  });

  test("matching ignores case and finds the text anywhere in the ticker or name", () => {
    const model = newDashboard();

    model.setQuery({ ...defaultGridQuery, search: "COIN" });
    expect(gridTickers(model)).toEqual(["BTC", "DOGE", "LTC"]);

    model.setQuery({ ...defaultGridQuery, search: "tH" });
    expect(gridTickers(model)).toEqual(["ETH"]);
  });

  test("a query from a shared URL applies to the very first view", () => {
    const model = createDashboardModel({
      coins: trackedCoins,
      clock: { now: () => EVALUATED_AT },
      query: { ...defaultGridQuery, search: "doge" },
    });

    expect(gridTickers(model)).toEqual(["DOGE"]);
  });

  test("re-applying the same query leaves the view as it is", () => {
    const model = newDashboard();
    model.setQuery({ ...defaultGridQuery, search: "sol" });
    const view = model.view();
    let told = 0;
    model.subscribe(() => told++);

    model.setQuery({ ...defaultGridQuery, search: "sol" });

    expect(model.view()).toBe(view);
    expect(told).toBe(0);
  });

  test("clearing the search brings back every Coin Card in Default Order", () => {
    const model = newDashboard();
    model.setQuery({ ...defaultGridQuery, search: "sol" });

    model.setQuery({ ...defaultGridQuery, search: "" });

    expect(gridTickers(model)).toEqual(trackedCoins.map((coin) => coin.ticker));
  });
});

describe("the empty grid", () => {
  test("when only the Featured Coin matches, the grid says it is featured above", () => {
    const model = newDashboard(solFeatured);
    const featured = model.view().featured;

    model.setQuery({ ...defaultGridQuery, search: "solana" });

    expect(model.view().grid).toEqual({
      cards: [],
      emptyMessage: "SOL is featured above",
    });
    expect(model.view().featured).toEqual(featured);
  });

  test.each([
    ["with a Featured Coin", solFeatured],
    ["without a Featured Coin", null],
  ])("when nothing matches, the grid says no coins match (%s)", (_, evaluation) => {
    const model = newDashboard(evaluation);

    model.setQuery({ ...defaultGridQuery, search: "pepe" });

    expect(model.view().grid).toEqual({
      cards: [],
      emptyMessage: "No coins match",
    });
  });

  test("a grid with Coin Cards has no message", () => {
    const model = newDashboard(solFeatured);

    model.setQuery({ ...defaultGridQuery, search: "s" });

    expect(model.view().grid.cards.length).toBeGreaterThan(0);
    expect(model.view().grid.emptyMessage).toBeNull();
  });
});
