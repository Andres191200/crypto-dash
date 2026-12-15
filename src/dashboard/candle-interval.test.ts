import { describe, expect, test } from "vitest";
import type { Candle } from "@/dashboard/binance-message";
import {
  createDashboardModel,
  type DashboardModel,
  type Evaluation,
  type FeaturedCandleInterval,
} from "@/dashboard/dashboard-model";
import { trackedCoins } from "@/tracked-coins";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Each Candle interval, its length, and how many Candles make 24 hours. */
const INTERVALS: [FeaturedCandleInterval, number, number][] = [
  ["5m", 5 * MINUTE, 288],
  ["15m", 15 * MINUTE, 96],
  ["30m", 30 * MINUTE, 48],
  ["1h", 60 * MINUTE, 24],
];

/** 12:00 UTC on 2026-12-10: the open time of the current Candle at every interval. */
const CURRENT_OPEN = Date.UTC(2026, 11, 10, 12, 0);
const EVALUATED_AT = CURRENT_OPEN + 4 * MINUTE;

/**
 * The last 24 hours of Candles at an interval, oldest first, as our server
 * serves them: the last one the current, still open Candle.
 */
function history(price: number, intervalMs: number): Candle[] {
  const count = DAY / intervalMs;
  return Array.from({ length: count }, (_, i) => ({
    openTime: CURRENT_OPEN - (count - 1 - i) * intervalMs,
    open: price,
    high: price + 1,
    low: price - 1,
    close: price,
    volume: 1_000,
  }));
}

/** A combined-stream `@kline_<interval>` message in Binance's wire shape. */
function candleMessage(
  symbol: string,
  interval: string,
  intervalMs: number,
  candle: { t: number; c: string },
): string {
  return JSON.stringify({
    stream: `${symbol.toLowerCase()}@kline_${interval}`,
    data: {
      e: "kline",
      E: candle.t + 2_000,
      s: symbol,
      k: {
        t: candle.t,
        T: candle.t + intervalMs - 1,
        s: symbol,
        i: interval,
        f: 7011845532,
        L: 7011908551,
        o: candle.c,
        c: candle.c,
        h: candle.c,
        l: candle.c,
        v: "363.25706000",
        n: 63020,
        x: false,
        q: "17228690.58628190",
        V: "165.33309000",
        Q: "7841470.09843420",
        B: "0",
      },
    },
  });
}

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
  candles: history(142, 15 * MINUTE),
};

function newDashboard(
  evaluation: Evaluation | null = solFeatured,
  interval?: FeaturedCandleInterval,
) {
  return createDashboardModel({
    coins: trackedCoins,
    clock: { now: () => EVALUATED_AT + 2_000 },
    evaluation,
    candleInterval: interval,
  });
}

function candles(model: DashboardModel): readonly Candle[] {
  const chart = model.view().featured?.chart;
  if (chart?.state !== "present") throw new Error("the chart is not present");
  return chart.candles;
}

describe("switching the Candle interval", () => {
  test("replaces the Candle history with the new interval's, asked of our server", () => {
    const model = newDashboard();

    model.setCandleInterval("5m");

    expect(model.view().featured?.chart).toEqual({ state: "loading" });
    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      interval: "5m",
    });

    model.candleHistoryLoaded(
      { coin: "SOL", interval: "5m" },
      history(141, 5 * MINUTE),
    );

    expect(model.view().featured?.chart).toEqual({
      state: "present",
      candles: history(141, 5 * MINUTE),
    });
    expect(model.view().candleHistoryRequest).toBeNull();
  });
});

describe("the Candle interval", () => {
  test("is 15m by default", () => {
    const model = newDashboard();

    expect(model.view().candleInterval).toBe("15m");
    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("switches the Featured Coin's @kline stream to the new interval", () => {
    const model = newDashboard();

    model.setCandleInterval("1h");

    expect(model.view().candleInterval).toBe("1h");
    expect(model.view().streams).toContain("solusdt@kline_1h");
    expect(model.view().streams).not.toContain("solusdt@kline_15m");
  });

  test("from a shared link applies from the start, asking our server for its history", () => {
    const model = newDashboard(solFeatured, "30m");

    expect(model.view().candleInterval).toBe("30m");
    expect(model.view().featured?.chart).toEqual({ state: "loading" });
    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      interval: "30m",
    });
    expect(model.view().streams).toContain("solusdt@kline_30m");
  });

  test("back to 15m shows the evaluation's 15m history again, with no request", () => {
    const model = newDashboard();
    model.setCandleInterval("5m");
    model.candleHistoryLoaded(
      { coin: "SOL", interval: "5m" },
      history(141, 5 * MINUTE),
    );

    model.setCandleInterval("15m");

    expect(candles(model)).toEqual(history(142, 15 * MINUTE));
    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("whose history failed to load shows the chart unavailable", () => {
    const model = newDashboard();
    model.setCandleInterval("5m");

    model.candleHistoryLoaded({ coin: "SOL", interval: "5m" }, null);

    expect(model.view().featured?.chart).toEqual({ state: "unavailable" });
    expect(model.view().featured?.data.state).toBe("present");
  });

  test("ignores a history that arrives after the visitor switched again", () => {
    const model = newDashboard();
    model.setCandleInterval("5m");
    model.setCandleInterval("30m");

    model.candleHistoryLoaded(
      { coin: "SOL", interval: "5m" },
      history(141, 5 * MINUTE),
    );

    expect(model.view().featured?.chart).toEqual({ state: "loading" });
    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      interval: "30m",
    });
  });

  test("ignores live Candles of the interval switched away from", () => {
    const model = newDashboard();
    model.setCandleInterval("5m");
    model.candleHistoryLoaded(
      { coin: "SOL", interval: "5m" },
      history(141, 5 * MINUTE),
    );
    const before = model.view();

    model.receive(
      candleMessage("SOLUSDT", "15m", 15 * MINUTE, {
        t: CURRENT_OPEN + 15 * MINUTE,
        c: "150.00000000",
      }),
    );

    expect(model.view()).toBe(before);
  });

  test("has no history to ask for without a Featured Coin", () => {
    const model = newDashboard(null, "5m");

    expect(model.view().featured).toBeNull();
    expect(model.view().candleHistoryRequest).toBeNull();
  });
});

describe.each(INTERVALS)("live Candles at %s", (interval, intervalMs, count) => {
  function atInterval() {
    const model = newDashboard();
    model.setCandleInterval(interval);
    model.candleHistoryLoaded(
      { coin: "SOL", interval },
      history(141, intervalMs),
    );
    return model;
  }

  test(`the chart holds the last 24 hours: ${count} Candles`, () => {
    expect(candles(atInterval())).toHaveLength(count);
  });

  test("a new Candle pushes the oldest out of the 24 hours", () => {
    const model = atInterval();
    const oldest = history(141, intervalMs)[0];

    for (let n = 1; n <= 3; n++) {
      model.receive(
        candleMessage("SOLUSDT", interval, intervalMs, {
          t: CURRENT_OPEN + n * intervalMs,
          c: "142.50000000",
        }),
      );
    }

    const shown = candles(model);
    expect(shown).toHaveLength(count);
    expect(shown[0].openTime).toBe(oldest.openTime + 3 * intervalMs);
    expect(shown.at(-1)).toEqual({
      openTime: CURRENT_OPEN + 3 * intervalMs,
      open: 142.5,
      high: 142.5,
      low: 142.5,
      close: 142.5,
      volume: 363.25706,
    });
  });

  test("a message for the current Candle replaces it", () => {
    const model = atInterval();

    model.receive(
      candleMessage("SOLUSDT", interval, intervalMs, {
        t: CURRENT_OPEN,
        c: "143.25000000",
      }),
    );

    const shown = candles(model);
    expect(shown).toHaveLength(count);
    expect(shown.at(-1)?.close).toBe(143.25);
  });
});

describe("a new Featured Coin", () => {
  const dogeFeatured: Evaluation = {
    featured: "DOGE",
    evaluatedAt: EVALUATED_AT + 30 * MINUTE,
    stats: {},
    candles: history(0.17, 15 * MINUTE),
  };

  test("keeps the selected interval, asking for the new coin's history at it", () => {
    const model = newDashboard();
    model.setCandleInterval("5m");
    model.candleHistoryLoaded(
      { coin: "SOL", interval: "5m" },
      history(141, 5 * MINUTE),
    );

    model.evaluate(dogeFeatured);

    expect(model.view().candleInterval).toBe("5m");
    expect(model.view().featured?.chart).toEqual({ state: "loading" });
    expect(model.view().candleHistoryRequest).toEqual({
      coin: "DOGE",
      interval: "5m",
    });
    expect(model.view().streams).toContain("dogeusdt@kline_5m");

    model.candleHistoryLoaded(
      { coin: "DOGE", interval: "5m" },
      history(0.18, 5 * MINUTE),
    );

    expect(candles(model)).toEqual(history(0.18, 5 * MINUTE));
  });

  test("drops a history still on its way for the previous coin", () => {
    const model = newDashboard();
    model.setCandleInterval("1h");

    model.evaluate(dogeFeatured);
    model.candleHistoryLoaded(
      { coin: "SOL", interval: "1h" },
      history(141, 60 * MINUTE),
    );

    expect(model.view().featured?.chart).toEqual({ state: "loading" });
  });

  test("at 15m brings the evaluation's history, as before", () => {
    const model = newDashboard();

    model.evaluate(dogeFeatured);

    expect(model.view().candleInterval).toBe("15m");
    expect(candles(model)).toEqual(history(0.17, 15 * MINUTE));
  });

  test("with the same coin again keeps the chart at a non-default interval", () => {
    const model = newDashboard();
    model.setCandleInterval("5m");
    model.candleHistoryLoaded(
      { coin: "SOL", interval: "5m" },
      history(141, 5 * MINUTE),
    );

    model.evaluate({ ...solFeatured, evaluatedAt: EVALUATED_AT + 30 * MINUTE });

    expect(candles(model)).toEqual(history(141, 5 * MINUTE));
    expect(model.view().candleHistoryRequest).toBeNull();
  });
});
