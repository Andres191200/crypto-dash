import { describe, expect, test } from "vitest";
import type { Candle } from "@/dashboard/binance-message";
import {
  createDashboardModel,
  type DashboardModel,
  type Evaluation,
} from "@/dashboard/dashboard-model";
import { trackedCoins } from "@/tracked-coins";

const MINUTE = 60_000;
const FIFTEEN_MINUTES = 15 * MINUTE;

/** 12:00 UTC on 2026-12-10: the open time of the current 15m Candle. */
const CURRENT_OPEN = Date.UTC(2026, 11, 10, 12, 0);
/** The server evaluated four minutes into the current Candle. */
const EVALUATED_AT = CURRENT_OPEN + 4 * MINUTE;

/**
 * The last 24 hours of 15m Candles, oldest first, as the server fetched
 * them: 96 Candles, the last one the Candle open when it fetched them, by
 * default the current one.
 */
function history(price: number, lastOpen = CURRENT_OPEN): Candle[] {
  return Array.from({ length: 96 }, (_, i) => ({
    openTime: lastOpen - (95 - i) * FIFTEEN_MINUTES,
    open: price,
    high: price + 1,
    low: price - 1,
    close: price,
    volume: 1_000,
  }));
}

/**
 * A combined-stream `@kline_15m` message exactly as Binance sends it, with
 * every field of the wire shape present.
 */
function candleMessage(
  symbol: string,
  candle: { t: number; o: string; h: string; l: string; c: string; x?: boolean },
  interval = "15m",
): string {
  return JSON.stringify({
    stream: `${symbol.toLowerCase()}@kline_${interval}`,
    data: {
      e: "kline",
      E: candle.t + 2 * MINUTE,
      s: symbol,
      k: {
        t: candle.t,
        T: candle.t + FIFTEEN_MINUTES - 1,
        s: symbol,
        i: interval,
        f: 7011845532,
        L: 7011908551,
        o: candle.o,
        c: candle.c,
        h: candle.h,
        l: candle.l,
        v: "363.25706000",
        n: 63020,
        x: candle.x ?? false,
        q: "17228690.58628190",
        V: "165.33309000",
        Q: "7841470.09843420",
        B: "0",
      },
    },
  });
}

const solStats = {
  lastPrice: 142.37,
  changePercent: 7.81,
  high: 144.1,
  low: 131.02,
  quoteVolume: 1180543210.55,
};

const solFeatured: Evaluation = {
  featured: "SOL",
  evaluatedAt: EVALUATED_AT,
  stats: { SOLUSDT: solStats },
  candles: history(142),
};

function newDashboard(evaluation: Evaluation | null, log: string[] = []) {
  const model = createDashboardModel({
    coins: trackedCoins,
    clock: { now: () => EVALUATED_AT + 2_000 },
    evaluation,
    logUnreadable: (raw) => log.push(raw),
  });
  return model;
}

function candles(model: DashboardModel): readonly Candle[] {
  const chart = model.view().featured?.chart;
  if (chart?.state !== "present") throw new Error("the chart is not present");
  return chart.candles;
}

describe("the Featured Card's Candle chart", () => {
  test("shows the Featured Coin's last 24 hours of 15m Candles from the evaluation", () => {
    const model = newDashboard(solFeatured);

    expect(model.view().featured?.chart).toEqual({
      state: "present",
      candles: history(142),
    });
  });

  test("is unavailable when the Candle history could not be loaded, while the stats still show", () => {
    const model = newDashboard({ ...solFeatured, candles: null });

    const featured = model.view().featured;
    expect(featured?.chart).toEqual({ state: "unavailable" });
    expect(featured?.data.state).toBe("present");
  });
});

describe("live Candles from the @kline_15m stream", () => {
  test("a message for the current Candle's open time replaces that Candle", () => {
    const model = newDashboard(solFeatured);

    model.receive(
      candleMessage("SOLUSDT", {
        t: CURRENT_OPEN,
        o: "142.00000000",
        h: "145.20000000",
        l: "140.50000000",
        c: "144.85000000",
      }),
    );

    const shown = candles(model);
    expect(shown).toHaveLength(96);
    expect(shown.slice(0, 95)).toEqual(history(142).slice(0, 95));
    expect(shown.at(-1)).toEqual({
      openTime: CURRENT_OPEN,
      open: 142,
      high: 145.2,
      low: 140.5,
      close: 144.85,
      volume: 363.25706,
    });
  });

  test("a message with a newer open time appends a new Candle", () => {
    const model = newDashboard(solFeatured);
    const nextOpen = CURRENT_OPEN + FIFTEEN_MINUTES;

    model.receive(
      candleMessage("SOLUSDT", {
        t: CURRENT_OPEN,
        o: "142.00000000",
        h: "143.00000000",
        l: "141.00000000",
        c: "142.60000000",
        x: true,
      }),
    );
    model.receive(
      candleMessage("SOLUSDT", {
        t: nextOpen,
        o: "142.60000000",
        h: "142.90000000",
        l: "142.40000000",
        c: "142.75000000",
      }),
    );

    expect(candles(model).slice(-2)).toEqual([
      { openTime: CURRENT_OPEN, open: 142, high: 143, low: 141, close: 142.6, volume: 363.25706 },
      { openTime: nextOpen, open: 142.6, high: 142.9, low: 142.4, close: 142.75, volume: 363.25706 },
    ]);
  });

  test("the chart keeps the last 24 hours: a new Candle pushes the oldest out", () => {
    const model = newDashboard(solFeatured);
    const oldest = history(142)[0];

    for (let n = 1; n <= 3; n++) {
      model.receive(
        candleMessage("SOLUSDT", {
          t: CURRENT_OPEN + n * FIFTEEN_MINUTES,
          o: "142.00000000",
          h: "143.00000000",
          l: "141.00000000",
          c: "142.50000000",
        }),
      );
    }

    const shown = candles(model);
    expect(shown).toHaveLength(96);
    expect(shown[0].openTime).toBe(oldest.openTime + 3 * FIFTEEN_MINUTES);
    expect(shown.at(-1)?.openTime).toBe(CURRENT_OPEN + 3 * FIFTEEN_MINUTES);
  });

  test.each([
    [
      "another coin's Candle, e.g. one still arriving from the previous Featured Coin",
      candleMessage("BTCUSDT", {
        t: CURRENT_OPEN,
        o: "47400.00000000",
        h: "47500.00000000",
        l: "47300.00000000",
        c: "47432.18000000",
      }),
    ],
    [
      "a Candle of another interval",
      candleMessage(
        "SOLUSDT",
        { t: CURRENT_OPEN, o: "142.0", h: "150.0", l: "140.0", c: "149.0" },
        "1h",
      ),
    ],
    [
      "a Candle older than the current one",
      candleMessage("SOLUSDT", {
        t: CURRENT_OPEN - 3 * FIFTEEN_MINUTES,
        o: "142.00000000",
        h: "150.00000000",
        l: "140.00000000",
        c: "149.00000000",
      }),
    ],
  ])("%s leaves the chart as it is", (_, raw) => {
    const model = newDashboard(solFeatured);
    const before = model.view();

    model.receive(raw);

    expect(model.view()).toBe(before);
  });

  test("while the chart is unavailable, live Candles leave it unavailable", () => {
    const model = newDashboard({ ...solFeatured, candles: null });
    const before = model.view();

    model.receive(
      candleMessage("SOLUSDT", {
        t: CURRENT_OPEN,
        o: "142.00000000",
        h: "145.20000000",
        l: "140.50000000",
        c: "144.85000000",
      }),
    );

    expect(model.view()).toBe(before);
    expect(model.view().featured?.chart).toEqual({ state: "unavailable" });
  });

  test("a malformed @kline message is discarded as unreadable", () => {
    const log: string[] = [];
    const model = newDashboard(solFeatured, log);
    const before = model.view();
    const message = JSON.parse(
      candleMessage("SOLUSDT", {
        t: CURRENT_OPEN,
        o: "142.0",
        h: "high",
        l: "140.0",
        c: "141.0",
      }),
    );

    model.receive(JSON.stringify(message));

    expect(model.view()).toBe(before);
    expect(log).toHaveLength(1);
  });
});

describe("a gap between the Candle history and the live Candles", () => {
  /** A live Candle three intervals after the history's last: two missed. */
  const afterGap = {
    t: CURRENT_OPEN + 3 * FIFTEEN_MINUTES,
    o: "143.00000000",
    h: "144.00000000",
    l: "142.50000000",
    c: "143.70000000",
  };
  const liveAfterGap = {
    openTime: afterGap.t,
    open: 143,
    high: 144,
    low: 142.5,
    close: 143.7,
    volume: 363.25706,
  };

  /** Whether each Candle opens one interval after the one before it. */
  function contiguous(shown: readonly Candle[]): boolean {
    return shown.every(
      (candle, i) =>
        i === 0 || candle.openTime - shown[i - 1].openTime === FIFTEEN_MINUTES,
    );
  }

  test("a live Candle that leaves a gap asks our server for fresh Candle history, while the chart keeps it", () => {
    const model = newDashboard(solFeatured);

    model.receive(candleMessage("SOLUSDT", afterGap));

    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      interval: "15m",
    });
    expect(candles(model).at(-1)).toEqual(liveAfterGap);
  });

  test("a live Candle right after the last one asks for nothing", () => {
    const model = newDashboard(solFeatured);

    model.receive(
      candleMessage("SOLUSDT", { ...afterGap, t: CURRENT_OPEN + FIFTEEN_MINUTES }),
    );

    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("the fresh Candle history fills the gap, and the live Candle stays the current one", () => {
    const model = newDashboard(solFeatured);
    model.receive(candleMessage("SOLUSDT", afterGap));
    const request = model.view().candleHistoryRequest!;

    // Our server's history ends with the same Candle, as it stood a moment
    // earlier.
    model.candleHistoryLoaded(request, history(141, afterGap.t));

    const shown = candles(model);
    expect(shown).toHaveLength(96);
    expect(contiguous(shown)).toBe(true);
    expect(shown.at(-1)).toEqual(liveAfterGap);
    expect(shown.at(-2)).toEqual(history(141, afterGap.t).at(-2));
    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("a fresh Candle history that fails leaves the chart as it is", () => {
    const model = newDashboard(solFeatured);
    model.receive(candleMessage("SOLUSDT", afterGap));
    const before = candles(model);

    model.candleHistoryLoaded(model.view().candleHistoryRequest!, null);

    expect(candles(model)).toEqual(before);
    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("a newer evaluation of the same coin merges its history with the live Candles, keeping newer ones", () => {
    const model = newDashboard(solFeatured);
    const next = CURRENT_OPEN + FIFTEEN_MINUTES;
    const latest = CURRENT_OPEN + 2 * FIFTEEN_MINUTES;
    for (const t of [next, latest]) {
      model.receive(candleMessage("SOLUSDT", { ...afterGap, t }));
    }

    // Served from the cache, its history ends a Candle before the stream.
    model.evaluate({
      ...solFeatured,
      evaluatedAt: EVALUATED_AT + 30 * MINUTE,
      candles: history(141, next),
    });

    const shown = candles(model);
    expect(shown).toHaveLength(96);
    expect(contiguous(shown)).toBe(true);
    expect(shown.at(-1)).toEqual({ ...liveAfterGap, openTime: latest });
    expect(model.view().candleHistoryRequest).toBeNull();
  });
});

describe("a new Featured Coin", () => {
  const dogeFeatured: Evaluation = {
    featured: "DOGE",
    evaluatedAt: EVALUATED_AT + 30 * MINUTE,
    stats: {
      DOGEUSDT: {
        lastPrice: 0.17345,
        changePercent: 9.6,
        high: 0.18,
        low: 0.158,
        quoteVolume: 803200000,
      },
    },
    candles: history(0.17),
  };

  test("brings its own Candle history, in place of the previous coin's", () => {
    const model = newDashboard(solFeatured);
    model.receive(
      candleMessage("SOLUSDT", {
        t: CURRENT_OPEN + FIFTEEN_MINUTES,
        o: "142.00000000",
        h: "143.00000000",
        l: "141.00000000",
        c: "142.50000000",
      }),
    );

    model.evaluate(dogeFeatured);

    expect(candles(model)).toEqual(history(0.17));
  });

  test("whose Candle history failed shows the chart unavailable", () => {
    const model = newDashboard(solFeatured);

    model.evaluate({ ...dogeFeatured, candles: null });

    expect(model.view().featured?.chart).toEqual({ state: "unavailable" });
  });
});

describe("the market streams", () => {
  const tickerStreams = trackedCoins.map(
    (coin) => `${coin.symbol.toLowerCase()}@ticker`,
  );

  test("are every Tracked Coin's @ticker and the Featured Coin's @kline_15m", () => {
    const model = newDashboard(solFeatured);

    expect(model.view().streams).toEqual([
      ...tickerStreams,
      "solusdt@kline_15m",
    ]);
  });

  test("have no @kline stream without a Featured Coin", () => {
    expect(newDashboard(null).view().streams).toEqual(tickerStreams);
    expect(
      newDashboard({
        featured: null,
        evaluatedAt: EVALUATED_AT,
        stats: {},
        candles: null,
      }).view().streams,
    ).toEqual(tickerStreams);
  });

  test("switch the @kline stream to a new Featured Coin", () => {
    const model = newDashboard(solFeatured);

    model.evaluate({
      featured: "DOGE",
      evaluatedAt: EVALUATED_AT + 30 * MINUTE,
      stats: {},
      candles: history(0.17),
    });

    expect(model.view().streams).toEqual([
      ...tickerStreams,
      "dogeusdt@kline_15m",
    ]);
  });
});

describe("retrying an unavailable chart", () => {
  test("asks our server for the Candle history and shows the chart loading", () => {
    const model = newDashboard({ ...solFeatured, candles: null });

    model.retryCandleHistory();

    expect(model.view().featured?.chart).toEqual({ state: "loading" });
    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      interval: "15m",
    });
  });

  test("shows the chart once the Candle history arrives", () => {
    const model = newDashboard({ ...solFeatured, candles: null });
    model.retryCandleHistory();

    model.candleHistoryLoaded({ coin: "SOL", interval: "15m" }, history(142));

    expect(candles(model)).toEqual(history(142));
    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("that fails again leaves the chart unavailable", () => {
    const model = newDashboard({ ...solFeatured, candles: null });
    model.retryCandleHistory();

    model.candleHistoryLoaded({ coin: "SOL", interval: "15m" }, null);

    expect(model.view().featured?.chart).toEqual({ state: "unavailable" });
  });

  test("does nothing while the chart is shown", () => {
    const model = newDashboard(solFeatured);
    const before = model.view();

    model.retryCandleHistory();

    expect(model.view()).toBe(before);
  });
});
