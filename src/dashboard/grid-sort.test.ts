import { describe, expect, test } from "vitest";
import {
  createDashboardModel,
  defaultGridQuery,
  type Clock,
  type DashboardModel,
  type Evaluation,
  type GridQuery,
} from "@/dashboard/dashboard-model";
import type { Stats24h } from "@/dashboard/binance-message";
import { trackedCoins, type Ticker } from "@/tracked-coins";

/** 12:04:00 UTC on 2026-12-10, when the server evaluated. */
const EVALUATED_AT = Date.UTC(2026, 11, 10, 12, 4);

/** A clock the test moves by hand. */
function fakeClock(start = EVALUATED_AT + 2_000) {
  let now = start;
  const clock: Clock = { now: () => now };
  return { clock, advance: (ms: number) => (now += ms) };
}

function stats(changePercent: number, quoteVolume: number): Stats24h {
  return { lastPrice: 10, changePercent, high: 11, low: 9, quoteVolume };
}

/**
 * A day where no coin is up, so there is no Featured Coin and all 16 are in
 * the grid. Each coin's 24h Change and 24h Volume (USDT) are distinct.
 */
const redDay: Evaluation = {
  featured: null,
  evaluatedAt: EVALUATED_AT,
  stats: {
    BTCUSDT: stats(-0.5, 1_700_000_000),
    ETHUSDT: stats(-2.1, 1_000_000_000),
    BNBUSDT: stats(-1.2, 400_000_000),
    SOLUSDT: stats(-3.4, 1_200_000_000),
    XRPUSDT: stats(-0.9, 900_000_000),
    DOGEUSDT: stats(-6.3, 500_000_000),
    ADAUSDT: stats(-4.4, 300_000_000),
    TRXUSDT: stats(-0.1, 200_000_000),
    AVAXUSDT: stats(-5.0, 150_000_000),
    LINKUSDT: stats(-2.7, 250_000_000),
    DOTUSDT: stats(-3.9, 120_000_000),
    LTCUSDT: stats(-1.5, 350_000_000),
    SUIUSDT: stats(-7.2, 600_000_000),
    NEARUSDT: stats(-2.2, 110_000_000),
    ATOMUSDT: stats(-1.8, 90_000_000),
    UNIUSDT: stats(-0.3, 130_000_000),
  },
  candles: null,
};

function newDashboard({
  evaluation = redDay,
  query = defaultGridQuery,
}: { evaluation?: Evaluation | null; query?: GridQuery } = {}) {
  const time = fakeClock();
  const model = createDashboardModel({
    coins: trackedCoins,
    clock: time.clock,
    evaluation,
    query,
  });
  /**
   * Lets `ms` pass, ticking the model only when it asks to be ticked, as
   * the browser does.
   */
  const pass = (ms: number) => {
    const until = time.clock.now() + ms;
    for (;;) {
      const at = model.nextTickAt();
      if (at === null || at > until) break;
      time.advance(Math.max(0, at - time.clock.now()));
      model.tick();
    }
    time.advance(until - time.clock.now());
  };
  return { model, pass, ...time };
}

/** A combined-stream `@ticker` message in Binance's wire shape. */
function tickerMessage(
  symbol: string,
  { changePercent, quoteVolume }: { changePercent: string; quoteVolume: string },
): string {
  return JSON.stringify({
    stream: `${symbol.toLowerCase()}@ticker`,
    data: {
      e: "24hrTicker",
      E: 1796931854018,
      s: symbol,
      p: "0.31000000",
      P: changePercent,
      w: "10.00000000",
      x: "10.00000000",
      c: "10.00000000",
      Q: "1.00000000",
      b: "10.00000000",
      B: "2.60642000",
      a: "10.00000000",
      A: "2.66551000",
      o: "10.00000000",
      h: "11.00000000",
      l: "9.00000000",
      v: "34953.04805000",
      q: quoteVolume,
      O: 1796845454007,
      C: 1796931854007,
      F: 7005982135,
      L: 7011908392,
      n: 5926258,
    },
  });
}

/** DOGE, last on 24h Change on the red day, suddenly up 9% on huge volume. */
const dogeSurges = tickerMessage("DOGEUSDT", {
  changePercent: "9.000",
  quoteVolume: "9000000000.00000000",
});

function gridTickers(model: DashboardModel): Ticker[] {
  return model.view().grid.cards.map((card) => card.coin.ticker);
}

describe("sorting the grid", () => {
  test("by 24h Change, descending: the biggest gain first", () => {
    const { model } = newDashboard();

    model.setQuery({ ...defaultGridQuery, sort: "change", direction: "desc" });

    expect(gridTickers(model)).toEqual([
      "TRX",
      "UNI",
      "BTC",
      "XRP",
      "BNB",
      "LTC",
      "ATOM",
      "ETH",
      "NEAR",
      "LINK",
      "SOL",
      "DOT",
      "ADA",
      "AVAX",
      "DOGE",
      "SUI",
    ]);
  });

  test.each<[GridQuery["sort"], GridQuery["direction"], Ticker[]]>([
    [
      "change",
      "asc",
      [
        "SUI",
        "DOGE",
        "AVAX",
        "ADA",
        "DOT",
        "SOL",
        "LINK",
        "NEAR",
        "ETH",
        "ATOM",
        "LTC",
        "BNB",
        "XRP",
        "BTC",
        "UNI",
        "TRX",
      ],
    ],
    [
      "volume",
      "desc",
      [
        "BTC",
        "SOL",
        "ETH",
        "XRP",
        "SUI",
        "DOGE",
        "BNB",
        "LTC",
        "ADA",
        "LINK",
        "TRX",
        "AVAX",
        "UNI",
        "DOT",
        "NEAR",
        "ATOM",
      ],
    ],
    [
      "volume",
      "asc",
      [
        "ATOM",
        "NEAR",
        "DOT",
        "UNI",
        "AVAX",
        "TRX",
        "LINK",
        "ADA",
        "LTC",
        "BNB",
        "DOGE",
        "SUI",
        "XRP",
        "ETH",
        "SOL",
        "BTC",
      ],
    ],
    [
      "name",
      "asc",
      [
        "AVAX", // Avalanche
        "BTC", // Bitcoin
        "BNB",
        "ADA", // Cardano
        "LINK", // Chainlink
        "ATOM", // Cosmos
        "DOGE", // Dogecoin
        "ETH", // Ethereum
        "LTC", // Litecoin
        "NEAR", // NEAR Protocol
        "DOT", // Polkadot
        "SOL", // Solana
        "SUI",
        "TRX", // TRON
        "UNI", // Uniswap
        "XRP",
      ],
    ],
    [
      "name",
      "desc",
      [
        "XRP",
        "UNI",
        "TRX",
        "SUI",
        "SOL",
        "DOT",
        "NEAR",
        "LTC",
        "ETH",
        "DOGE",
        "ATOM",
        "LINK",
        "ADA",
        "BNB",
        "BTC",
        "AVAX",
      ],
    ],
  ])("by %s, %s", (sort, direction, expected) => {
    const { model } = newDashboard();

    model.setQuery({ search: "", sort, direction } as GridQuery);

    expect(gridTickers(model)).toEqual(expected);
  });

  test.each<GridQuery["direction"]>(["desc", "asc"])(
    "ties fall back to Default Order (%s)",
    (direction) => {
      const level = stats(-1, 500_000_000);
      const { model } = newDashboard({
        evaluation: {
          ...redDay,
          stats: {
            ...redDay.stats,
            UNIUSDT: level,
            ETHUSDT: level,
            SOLUSDT: level,
          },
        },
      });

      model.setQuery({ search: "", sort: "volume", direction } as GridQuery);

      const tied = gridTickers(model).filter((ticker) =>
        ["UNI", "ETH", "SOL"].includes(ticker),
      );
      expect(tied).toEqual(["ETH", "SOL", "UNI"]);
    },
  );

  test.each<GridQuery["direction"]>(["desc", "asc"])(
    "coins with no data yet go last, in Default Order (%s)",
    (direction) => {
      const someMissing = { ...redDay.stats };
      delete someMissing.BTCUSDT;
      delete someMissing.DOGEUSDT;
      const { model } = newDashboard({ evaluation: { ...redDay, stats: someMissing } });

      model.setQuery({ search: "", sort: "change", direction } as GridQuery);

      expect(gridTickers(model).slice(-2)).toEqual(["BTC", "DOGE"]);
    },
  );

  test("Default is Default Order", () => {
    const { model } = newDashboard({
      query: { search: "", sort: "volume", direction: "desc" },
    });

    model.setQuery(defaultGridQuery);

    expect(gridTickers(model)).toEqual(trackedCoins.map((coin) => coin.ticker));
  });
});

describe("the Featured Card", () => {
  /** The red day, but SOL is up 7.81% and was featured. */
  const solFeatured: Evaluation = {
    ...redDay,
    featured: "SOL",
    stats: { ...redDay.stats, SOLUSDT: stats(7.81, 1_200_000_000) },
  };

  test.each<GridQuery>([
    { search: "", sort: "change", direction: "desc" },
    { search: "", sort: "change", direction: "asc" },
    { search: "", sort: "volume", direction: "desc" },
    { search: "", sort: "name", direction: "desc" },
  ])("sorting never affects it (by $sort, $direction)", (query) => {
    const { model, pass } = newDashboard({ evaluation: solFeatured });
    const featured = model.view().featured;

    model.setQuery(query);
    pass(60_000);

    expect(model.view().featured).toEqual(featured);
    expect(gridTickers(model)).not.toContain("SOL");
  });

  test("a coin that stops being featured returns to its sorted place", () => {
    const { model } = newDashboard({
      evaluation: solFeatured,
      query: { search: "", sort: "volume", direction: "desc" },
    });

    model.evaluate({ ...redDay, evaluatedAt: EVALUATED_AT + 60_000 });

    expect(gridTickers(model).slice(0, 3)).toEqual(["BTC", "SOL", "ETH"]);
  });
});

describe("when the order updates", () => {
  const byChange: GridQuery = { search: "", sort: "change", direction: "desc" };

  test("by a live criterion, the order holds while values change", () => {
    const { model } = newDashboard({ query: byChange });
    const before = gridTickers(model);

    model.receive(dogeSurges);

    expect(gridTickers(model)).toEqual(before);
  });

  test.each<GridQuery>([
    byChange,
    { search: "", sort: "volume", direction: "desc" },
  ])(
    "by a live criterion, the grid re-sorts on its own once 60 s have passed (by $sort)",
    (query) => {
      const { model, pass } = newDashboard({ query });
      model.receive(dogeSurges);

      pass(59_999);
      expect(gridTickers(model)[0]).not.toBe("DOGE");

      pass(1);
      expect(gridTickers(model)[0]).toBe("DOGE");
    },
  );

  test("a query change applies immediately, with the latest values", () => {
    const { model } = newDashboard({ query: byChange });
    model.receive(dogeSurges);

    model.setQuery({ ...byChange, direction: "asc" });

    expect(gridTickers(model).at(-1)).toBe("DOGE");
  });

  test.each<GridQuery>([
    defaultGridQuery,
    { search: "", sort: "name", direction: "asc" },
  ])("by $sort, the grid never reorders on its own", (query) => {
    const { model, pass } = newDashboard({ query });
    const before = gridTickers(model);

    model.receive(dogeSurges);
    pass(10 * 60_000);

    expect(gridTickers(model)).toEqual(before);
  });

  test("a live sort opened with no data yet re-sorts within a second of coins first getting data, then holds for 60 s", () => {
    const { model, pass } = newDashboard({ evaluation: null, query: byChange });
    pass(3_000);

    model.receive(
      tickerMessage("BTCUSDT", { changePercent: "1.000", quoteVolume: "1.0" }),
    );
    model.receive(dogeSurges);
    pass(1_000);

    expect(gridTickers(model).slice(0, 2)).toEqual(["DOGE", "BTC"]);

    // A coin that already had data rises: the order holds as usual.
    model.receive(
      tickerMessage("BTCUSDT", { changePercent: "20.000", quoteVolume: "1.0" }),
    );
    pass(58_999);
    expect(gridTickers(model)[0]).toBe("DOGE");

    pass(1);
    expect(gridTickers(model)[0]).toBe("BTC");
  });

  test("after a re-sort, the new order holds for another 60 s", () => {
    const { model, pass } = newDashboard({ query: byChange });
    pass(60_000);
    model.receive(dogeSurges);

    pass(59_999);
    expect(gridTickers(model)[0]).not.toBe("DOGE");

    pass(1);
    expect(gridTickers(model)[0]).toBe("DOGE");
  });
});
