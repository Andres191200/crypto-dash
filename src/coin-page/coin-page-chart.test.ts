import { describe, expect, test } from "vitest";
import type { ChartRange } from "@/coin-page/chart-range";
import {
  createCoinPageModel,
  type Candle,
  type Clock,
} from "@/coin-page/coin-page-model";
import { trackedCoins } from "@/tracked-coins";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** The open time of the current 1h Candle in these tests. */
const CURRENT_OPEN = Date.UTC(2026, 11, 10, 12, 0);

/** A clock the test moves by hand. */
function fakeClock(start = CURRENT_OPEN + 4 * MINUTE) {
  let now = start;
  const clock: Clock = { now: () => now };
  return { clock, advance: (ms: number) => (now += ms) };
}

const sol = trackedCoins.find((c) => c.ticker === "SOL")!;

/**
 * A Candle history as our server serves it: `count` Candles `intervalMs`
 * apart, oldest first, the last one opening at `lastOpen`, around `price`.
 */
function history(
  count: number,
  intervalMs: number,
  { price = 142, lastOpen = CURRENT_OPEN } = {},
): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const open = price + (i % 7) - 3;
    return {
      openTime: lastOpen - (count - 1 - i) * intervalMs,
      open,
      high: open + 2,
      low: open - 2,
      close: open + 1,
      volume: 1000 + i,
    };
  });
}

type CandleFields = {
  /** Open time, epoch ms. */
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
  /** Whether the Candle is closed. */
  x?: boolean;
};

/**
 * A combined-stream `@kline_<interval>` message exactly as Binance sends
 * it, with every field of the wire shape present.
 */
function candleMessage(
  symbol: string,
  interval: string,
  intervalMs: number,
  { x = false, ...fields }: CandleFields,
): string {
  return JSON.stringify({
    stream: `${symbol.toLowerCase()}@kline_${interval}`,
    data: {
      e: "kline",
      E: fields.t + 61_000,
      s: symbol,
      k: {
        t: fields.t,
        T: fields.t + intervalMs - 1,
        s: symbol,
        i: interval,
        f: 7011908001,
        L: 7011908392,
        o: fields.o,
        c: fields.c,
        h: fields.h,
        l: fields.l,
        v: "1520.31000000",
        n: 392,
        x,
        q: "216311.28000000",
        V: "803.12000000",
        Q: "114288.91000000",
        B: "0",
      },
    },
  });
}

/** A combined-stream `@ticker` message exactly as Binance sends it. */
const solTicker = JSON.stringify({
  stream: "solusdt@ticker",
  data: {
    e: "24hrTicker",
    E: 1796931854018,
    s: "SOLUSDT",
    p: "10.31000000",
    P: "7.810",
    w: "139.77603426",
    x: "132.06000000",
    c: "142.37000000",
    Q: "4.41000000",
    b: "142.37000000",
    B: "260.64200000",
    a: "142.37000000",
    A: "266.55100000",
    o: "132.06000000",
    h: "144.10000000",
    l: "131.02000000",
    v: "8340212.11000000",
    q: "1180543210.55000000",
    O: 1796845454007,
    C: 1796931854007,
    F: 7005982135,
    L: 7011908392,
    n: 5926258,
  },
});

/** Each Chart Range: its Candle interval and how many Candles it covers. */
const RANGES: [ChartRange, string, number, number][] = [
  ["1d", "15m", 15 * MINUTE, 96],
  ["7d", "1h", HOUR, 168],
  ["1m", "4h", 4 * HOUR, 180],
  ["1y", "1d", 24 * HOUR, 365],
];

function newCoinPage({
  chartRange,
  candleHistory,
}: {
  chartRange?: ChartRange;
  candleHistory?: readonly Candle[] | null;
} = {}) {
  const time = fakeClock();
  const model = createCoinPageModel({
    coin: sol,
    clock: time.clock,
    chartRange,
    candleHistory,
  });
  return { model, ...time };
}

describe("the Candle chart", () => {
  test("shows the coin's Candle history for the Chart Range, and streams its Candles", () => {
    const candles = history(168, HOUR);

    const { model } = newCoinPage({ chartRange: "7d", candleHistory: candles });

    expect(model.view().chartRange).toBe("7d");
    expect(model.view().chart).toEqual({ state: "present", candles });
    expect(model.view().streams).toEqual([
      "solusdt@ticker",
      "solusdt@kline_1h",
    ]);
  });
});

describe.each(RANGES)(
  "live Candles at %s, from @kline_%s",
  (chartRange, interval, intervalMs, count) => {
    test(`a message for the current Candle updates it, keeping ${count} Candles`, () => {
      const candles = history(count, intervalMs);
      const { model } = newCoinPage({ chartRange, candleHistory: candles });

      model.receive(
        candleMessage("SOLUSDT", interval, intervalMs, {
          t: CURRENT_OPEN,
          o: "142.00000000",
          h: "150.00000000",
          l: "141.00000000",
          c: "149.50000000",
        }),
      );

      const chart = model.view().chart;
      expect(chart.state === "present" && chart.candles).toHaveLength(count);
      expect(chart.state === "present" && chart.candles.at(-1)).toEqual({
        openTime: CURRENT_OPEN,
        open: 142,
        high: 150,
        low: 141,
        close: 149.5,
        volume: 1520.31,
      });
      expect(chart.state === "present" && chart.candles.at(-2)).toEqual(
        candles.at(-2),
      );
    });

    test(`a new Candle is appended and pushes the oldest out, keeping ${count} Candles`, () => {
      const candles = history(count, intervalMs);
      const { model } = newCoinPage({ chartRange, candleHistory: candles });

      model.receive(
        candleMessage("SOLUSDT", interval, intervalMs, {
          t: CURRENT_OPEN + intervalMs,
          o: "143.00000000",
          h: "143.50000000",
          l: "142.80000000",
          c: "143.20000000",
        }),
      );

      const chart = model.view().chart;
      expect(chart.state === "present" && chart.candles).toHaveLength(count);
      expect(chart.state === "present" && chart.candles[0]).toEqual(candles[1]);
      expect(chart.state === "present" && chart.candles.at(-1)?.openTime).toBe(
        CURRENT_OPEN + intervalMs,
      );
    });
  },
);

describe("a gap between the Candle history and the live Candles", () => {
  /** A 7D chart whose live stream skips three 1h Candles. */
  function withGap() {
    const { model } = newCoinPage({
      chartRange: "7d",
      candleHistory: history(168, HOUR),
    });
    model.receive(
      candleMessage("SOLUSDT", "1h", HOUR, {
        t: CURRENT_OPEN + 4 * HOUR,
        o: "143.00000000",
        h: "143.50000000",
        l: "142.80000000",
        c: "143.20000000",
      }),
    );
    return model;
  }

  test("a live Candle that leaves a gap asks our server for fresh Candle history, while the chart keeps it", () => {
    const model = withGap();

    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      range: "7d",
    });
    const chart = model.view().chart;
    expect(chart.state === "present" && chart.candles.at(-1)?.close).toBe(
      143.2,
    );
  });

  test("a live Candle right after the last one asks for nothing", () => {
    const { model } = newCoinPage({
      chartRange: "7d",
      candleHistory: history(168, HOUR),
    });

    model.receive(
      candleMessage("SOLUSDT", "1h", HOUR, {
        t: CURRENT_OPEN + HOUR,
        o: "143.00000000",
        h: "143.50000000",
        l: "142.80000000",
        c: "143.20000000",
      }),
    );

    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("the fresh Candle history fills the gap, keeping the range's 168 Candles and the live Candle current", () => {
    const model = withGap();

    model.candleHistoryLoaded(
      { coin: "SOL", range: "7d" },
      history(168, HOUR, { lastOpen: CURRENT_OPEN + 4 * HOUR }),
    );

    const chart = model.view().chart;
    expect(chart.state === "present" && chart.candles).toHaveLength(168);
    expect(chart.state === "present" && chart.candles.at(-1)?.close).toBe(
      143.2,
    );
    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("a fresh Candle history that fails leaves the chart as it is", () => {
    const model = withGap();
    const before = model.view().chart;

    model.candleHistoryLoaded({ coin: "SOL", range: "7d" }, null);

    expect(model.view().chart).toBe(before);
    expect(model.view().candleHistoryRequest).toBeNull();
  });
});

describe("a Candle history that could not be loaded", () => {
  test("shows the chart unavailable, while the 24-hour stats still show", () => {
    const { model } = newCoinPage({ chartRange: "7d", candleHistory: null });
    model.receive(solTicker);

    expect(model.view().chart).toEqual({ state: "unavailable" });
    expect(model.view().candleHistoryRequest).toBeNull();
    expect(model.view().stats).toMatchObject({
      state: "present",
      stats: { price: "142.37" },
    });
  });

  test("leaves the chart unavailable when live Candles arrive", () => {
    const { model } = newCoinPage({ chartRange: "7d", candleHistory: null });

    model.receive(
      candleMessage("SOLUSDT", "1h", HOUR, {
        t: CURRENT_OPEN,
        o: "142.00000000",
        h: "150.00000000",
        l: "141.00000000",
        c: "149.50000000",
      }),
    );

    expect(model.view().chart).toEqual({ state: "unavailable" });
  });

  test("after a switch shows the chart unavailable", () => {
    const { model } = newCoinPage({ candleHistory: history(96, 15 * MINUTE) });
    model.setChartRange("7d");

    model.candleHistoryLoaded({ coin: "SOL", range: "7d" }, null);

    expect(model.view().chart).toEqual({ state: "unavailable" });
  });

  test("retrying asks our server again, showing the chart loading, then shows it", () => {
    const { model } = newCoinPage({ chartRange: "7d", candleHistory: null });

    model.retryCandleHistory();
    expect(model.view().chart).toEqual({ state: "loading" });
    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      range: "7d",
    });

    const candles = history(168, HOUR);
    model.candleHistoryLoaded({ coin: "SOL", range: "7d" }, candles);
    expect(model.view().chart).toEqual({ state: "present", candles });
  });

  test("retrying does nothing while the chart is shown", () => {
    const { model } = newCoinPage({ candleHistory: history(96, 15 * MINUTE) });
    const before = model.view();

    model.retryCandleHistory();

    expect(model.view()).toBe(before);
  });
});

describe("the Chart Range stats", () => {
  test("give the change from the first Candle's open to the last one's close, and the high and low, over the range's Candles", () => {
    // Opens cycle 97..103 from the first Candle; the last one (i = 167)
    // opens at 103 and closes at 104. Highs reach 105, lows 95.
    const { model } = newCoinPage({
      chartRange: "7d",
      candleHistory: history(168, HOUR, { price: 100 }),
    });

    expect(model.view().rangeStats).toEqual({
      label: "7D",
      data: {
        state: "present",
        stats: {
          change: "+7.22%",
          direction: "up",
          high: "105.00",
          low: "95.00",
        },
      },
    });
  });

  test("follow the live Candles", () => {
    const { model } = newCoinPage({
      chartRange: "1m",
      candleHistory: history(180, 4 * HOUR, { price: 100 }),
    });

    model.receive(
      candleMessage("SOLUSDT", "4h", 4 * HOUR, {
        t: CURRENT_OPEN,
        o: "103.00000000",
        h: "110.00000000",
        l: "90.00000000",
        c: "92.00000000",
      }),
    );

    expect(model.view().rangeStats).toEqual({
      label: "1M",
      data: {
        state: "present",
        stats: {
          // From the first Candle's open, 97, to the live close, 92.
          change: "-5.15%",
          direction: "down",
          high: "110.00",
          low: "90.00",
        },
      },
    });
  });

  test("are loading while the range's Candle history is, and missing when it failed", () => {
    const { model } = newCoinPage({ candleHistory: history(96, 15 * MINUTE) });

    model.setChartRange("1y");
    expect(model.view().rangeStats).toEqual({
      label: "1Y",
      data: { state: "loading" },
    });

    model.candleHistoryLoaded({ coin: "SOL", range: "1y" }, null);
    expect(model.view().rangeStats).toEqual({
      label: "1Y",
      data: { state: "missing" },
    });
  });

  test("are absent at 1D, where the 24-hour stats already tell it", () => {
    const { model } = newCoinPage({ candleHistory: history(96, 15 * MINUTE) });

    expect(model.view().rangeStats).toBeNull();
  });
});

describe("switching the Chart Range", () => {
  test("replaces the Candle history with the new range's, asked of our server, and the @kline stream with its interval's", () => {
    const { model } = newCoinPage({
      candleHistory: history(96, 15 * MINUTE),
    });

    model.setChartRange("7d");

    expect(model.view().chartRange).toBe("7d");
    expect(model.view().chart).toEqual({ state: "loading" });
    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      range: "7d",
    });
    expect(model.view().streams).toEqual([
      "solusdt@ticker",
      "solusdt@kline_1h",
    ]);

    const candles = history(168, HOUR);
    model.candleHistoryLoaded({ coin: "SOL", range: "7d" }, candles);

    expect(model.view().chart).toEqual({ state: "present", candles });
    expect(model.view().candleHistoryRequest).toBeNull();
  });

  test("ignores a history that arrives after the visitor switched again", () => {
    const { model } = newCoinPage({ candleHistory: history(96, 15 * MINUTE) });
    model.setChartRange("7d");
    model.setChartRange("1y");

    model.candleHistoryLoaded({ coin: "SOL", range: "7d" }, history(168, HOUR));

    expect(model.view().chart).toEqual({ state: "loading" });
    expect(model.view().candleHistoryRequest).toEqual({
      coin: "SOL",
      range: "1y",
    });
  });

  test("ignores live Candles of the interval switched away from", () => {
    const { model } = newCoinPage({ candleHistory: history(96, 15 * MINUTE) });
    model.setChartRange("7d");
    const candles = history(168, HOUR);
    model.candleHistoryLoaded({ coin: "SOL", range: "7d" }, candles);

    model.receive(
      candleMessage("SOLUSDT", "15m", 15 * MINUTE, {
        t: CURRENT_OPEN + 15 * MINUTE,
        o: "143.00000000",
        h: "143.50000000",
        l: "142.80000000",
        c: "143.20000000",
      }),
    );

    expect(model.view().chart).toEqual({ state: "present", candles });
  });

  test("to the Chart Range already shown changes nothing", () => {
    const { model } = newCoinPage({ candleHistory: history(96, 15 * MINUTE) });
    const before = model.view();

    model.setChartRange("1d");

    expect(model.view()).toBe(before);
  });
});
