import { describe, expect, test } from "vitest";
import type { Stats24h } from "@/dashboard/binance-message";
import {
  createDashboardModel,
  selectFeaturedCoin,
  type DashboardModel,
  type Evaluation,
} from "@/dashboard/dashboard-model";
import { trackedCoins, type CoinSymbol, type Ticker } from "@/tracked-coins";

/** 24h stats whose only interesting field is its 24h Change. */
function statsWithChange(changePercent: number): Stats24h {
  return {
    lastPrice: 100,
    changePercent,
    high: 110,
    low: 90,
    quoteVolume: 1_000_000,
  };
}

/** A 24h stats snapshot from 24h Changes keyed by Symbol. */
function snapshot(
  changes: Partial<Record<CoinSymbol, number>>,
): Partial<Record<CoinSymbol, Stats24h>> {
  return Object.fromEntries(
    Object.entries(changes).map(([symbol, change]) => [
      symbol,
      statsWithChange(change),
    ]),
  );
}

describe("Featured Coin selection", () => {
  test("picks the coin with the highest 24h Change above 0", () => {
    const featured = selectFeaturedCoin(
      trackedCoins,
      snapshot({
        BTCUSDT: 1.2,
        ETHUSDT: -3.4,
        SOLUSDT: 7.81,
        DOGEUSDT: 5.02,
        UNIUSDT: -0.4,
      }),
    );

    expect(featured?.ticker).toBe("SOL");
  });

  test("on a tie, the earlier coin in Default Order wins", () => {
    const featured = selectFeaturedCoin(
      trackedCoins,
      snapshot({ UNIUSDT: 4.5, ADAUSDT: 4.5, XRPUSDT: 4.5, BTCUSDT: 2 }),
    );

    expect(featured?.ticker).toBe("XRP");
  });

  test("there is no Featured Coin when no coin is above 0", () => {
    const featured = selectFeaturedCoin(
      trackedCoins,
      snapshot({ BTCUSDT: -0.01, ETHUSDT: 0, SOLUSDT: -6.2, DOGEUSDT: -1 }),
    );

    expect(featured).toBeNull();
  });

  test("Symbols missing from the snapshot are left out of the selection", () => {
    expect(
      selectFeaturedCoin(trackedCoins, snapshot({ LINKUSDT: 0.7 }))?.ticker,
    ).toBe("LINK");
    expect(selectFeaturedCoin(trackedCoins, {})).toBeNull();
  });
});

/** 12:04:00 UTC on 2026-12-10, when the server evaluated. */
const EVALUATED_AT = Date.UTC(2026, 11, 10, 12, 4);

function newDashboard(evaluation: Evaluation | null) {
  let now = EVALUATED_AT + 2_000;
  const model = createDashboardModel({
    coins: trackedCoins,
    clock: { now: () => now },
    evaluation,
  });
  return { model, advance: (ms: number) => (now += ms) };
}

function gridTickers(model: DashboardModel): Ticker[] {
  return model.view().grid.cards.map((card) => card.coin.ticker);
}

const defaultOrder = trackedCoins.map((coin) => coin.ticker);

describe("the Featured Card", () => {
  const solFeatured: Evaluation = {
    featured: "SOL",
    evaluatedAt: EVALUATED_AT,
    stats: {
      BTCUSDT: {
        lastPrice: 47432.18,
        changePercent: 1.2,
        high: 50642.12,
        low: 47182.44,
        quoteVolume: 1702939625.7589,
      },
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

  test("presents the evaluated Featured Coin with its stats and evaluation time", () => {
    const { model } = newDashboard(solFeatured);

    expect(model.view().featured).toEqual({
      coin: expect.objectContaining({ ticker: "SOL", name: "Solana" }),
      featuredSince: EVALUATED_AT,
      chart: { state: "unavailable" },
      data: {
        state: "present",
        stats: {
          price: "142.37",
          change: "+7.81%",
          direction: "up",
          high: "144.10",
          low: "131.02",
          volume: "1.2B",
        },
      },
    });
  });

  test("the Featured Coin is not in the grid", () => {
    const { model } = newDashboard(solFeatured);

    expect(gridTickers(model)).toEqual(
      defaultOrder.filter((ticker) => ticker !== "SOL"),
    );
  });

  test("the 24h stats snapshot seeds the Coin Cards, so they have data from the start", () => {
    const { model } = newDashboard(solFeatured);

    const [btc, eth] = model.view().grid.cards;
    expect(btc.data).toEqual({
      state: "present",
      stats: expect.objectContaining({ price: "47,432.18", change: "+1.20%" }),
    });
    expect(eth.data).toEqual({ state: "loading" });
  });

  test("on a red day there is no Featured Card and the grid has all 16 coins", () => {
    const { model } = newDashboard({
      featured: null,
      evaluatedAt: EVALUATED_AT,
      stats: { BTCUSDT: solFeatured.stats.BTCUSDT },
      candles: null,
    });

    expect(model.view().featured).toBeNull();
    expect(gridTickers(model)).toEqual(defaultOrder);
  });

  test("without an evaluation there is no Featured Card and the grid has all 16 coins", () => {
    const { model } = newDashboard(null);

    expect(model.view().featured).toBeNull();
    expect(gridTickers(model)).toEqual(defaultOrder);
  });

  test("the Featured Card follows the live stream", () => {
    const { model } = newDashboard(solFeatured);

    model.receive(solStats({ c: "150.02000000", P: "9.104" }));

    expect(model.view().featured?.data).toEqual({
      state: "present",
      stats: expect.objectContaining({ price: "150.02", change: "+9.10%" }),
    });
  });

  test("the Featured Coin stays featured after its live 24h Change turns negative", () => {
    const { model, advance } = newDashboard(solFeatured);

    advance(60_000);
    model.receive(solStats({ c: "128.80000000", P: "-2.513" }));
    model.tick();

    const featured = model.view().featured;
    expect(featured?.coin.ticker).toBe("SOL");
    expect(featured?.data).toEqual({
      state: "present",
      stats: expect.objectContaining({ change: "−2.51%", direction: "down" }),
    });
    expect(gridTickers(model)).not.toContain("SOL");
  });
});

describe("a new evaluation", () => {
  const solFeatured: Evaluation = {
    featured: "SOL",
    evaluatedAt: EVALUATED_AT,
    stats: {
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
  const halfAnHourLater = EVALUATED_AT + 30 * 60_000;
  const dogeFeatured: Evaluation = {
    featured: "DOGE",
    evaluatedAt: halfAnHourLater,
    stats: {
      SOLUSDT: {
        lastPrice: 133.5,
        changePercent: 1.4,
        high: 144.1,
        low: 131.02,
        quoteVolume: 1190000000,
      },
      DOGEUSDT: {
        lastPrice: 0.17345,
        changePercent: 9.6,
        high: 0.18,
        low: 0.158,
        quoteVolume: 803200000,
      },
    },
    candles: null,
  };

  test("features its coin, and the previous Featured Coin returns to its place in the grid", () => {
    const { model } = newDashboard(solFeatured);

    model.evaluate(dogeFeatured);

    const featured = model.view().featured;
    expect(featured?.coin.ticker).toBe("DOGE");
    expect(featured?.featuredSince).toBe(halfAnHourLater);
    expect(featured?.data).toEqual({
      state: "present",
      stats: expect.objectContaining({ price: "0.1735", change: "+9.60%" }),
    });
    expect(gridTickers(model)).toEqual(
      defaultOrder.filter((ticker) => ticker !== "DOGE"),
    );
  });

  test("on a red day removes the Featured Card", () => {
    const { model } = newDashboard(solFeatured);

    model.evaluate({
      featured: null,
      evaluatedAt: halfAnHourLater,
      stats: {},
      candles: null,
    });

    expect(model.view().featured).toBeNull();
    expect(gridTickers(model)).toEqual(defaultOrder);
  });

  test("on a red day says when the market was checked", () => {
    const { model } = newDashboard(solFeatured);

    model.evaluate({
      featured: null,
      evaluatedAt: halfAnHourLater,
      stats: {},
      candles: null,
    });

    expect(model.view().evaluatedAt).toBe(halfAnHourLater);
  });

  test("until the live stream delivers, the prices date from the evaluation", () => {
    const { model } = newDashboard(solFeatured);

    expect(model.view().pricesAsOf).toBe(EVALUATED_AT);
  });

  test("with no evaluation there is no check to tell of", () => {
    const { model } = newDashboard(null);

    expect(model.view().evaluatedAt).toBeNull();
  });

  test("seeds only Coin Cards the live stream has not filled yet", () => {
    const { model } = newDashboard(solFeatured);
    model.receive(solStats({ c: "150.02000000", P: "9.104" }));

    model.evaluate(dogeFeatured);

    const sol = model.view().grid.cards.find((c) => c.coin.ticker === "SOL");
    expect(sol?.data).toEqual({
      state: "present",
      stats: expect.objectContaining({ price: "150.02" }),
    });
  });

  test("the same evaluation again leaves the view as it is", () => {
    const { model } = newDashboard(solFeatured);
    const before = model.view();

    model.evaluate({ ...solFeatured });

    expect(model.view()).toBe(before);
  });

  test("an older evaluation is ignored", () => {
    const { model } = newDashboard(dogeFeatured);

    model.evaluate(solFeatured);

    expect(model.view().featured?.coin.ticker).toBe("DOGE");
  });

  test("no evaluation keeps the Featured Coin until there is a new one", () => {
    const { model } = newDashboard(solFeatured);

    model.evaluate(null);

    expect(model.view().featured?.coin.ticker).toBe("SOL");
  });

  test("subscribers are told when the Featured Coin changes", () => {
    const { model } = newDashboard(solFeatured);
    const seen: (string | undefined)[] = [];
    model.subscribe(() => seen.push(model.view().featured?.coin.ticker));

    model.evaluate(dogeFeatured);

    expect(seen).toEqual(["DOGE"]);
  });
});

/** A SOLUSDT `@ticker` message in Binance's combined-stream wire shape. */
function solStats({ c, P }: { c: string; P: string }): string {
  return JSON.stringify({
    stream: "solusdt@ticker",
    data: {
      e: "24hrTicker",
      E: EVALUATED_AT + 5_000,
      s: "SOLUSDT",
      p: "1.20000000",
      P,
      w: "140.10000000",
      x: "131.80000000",
      c,
      Q: "1.50000000",
      b: c,
      B: "120.00000000",
      a: c,
      A: "98.00000000",
      o: "131.80000000",
      h: "152.00000000",
      l: "126.40000000",
      v: "8432110.12000000",
      q: "1180543210.55000000",
      O: EVALUATED_AT - 86_395_000,
      C: EVALUATED_AT + 5_000,
      F: 1093355214,
      L: 1094551210,
      n: 1195997,
    },
  });
}
