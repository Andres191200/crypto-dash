import { describe, expect, test } from "vitest";
import {
  createDashboardModel,
  defaultGridQuery,
  type Clock,
  type DashboardModel,
  type Evaluation,
  type GridQuery,
} from "@/dashboard/dashboard-model";
import type { Ticker24h } from "@/dashboard/binance-message";
import { trackedCoins, type Ticker } from "@/tracked-coins";

/** 12:04:00 UTC on 2026-12-10, when the server evaluated. */
const EVALUATED_AT = Date.UTC(2026, 11, 10, 12, 4);

/** A clock the test moves by hand. */
function fakeClock(start = EVALUATED_AT + 2_000) {
  let now = start;
  const clock: Clock = { now: () => now };
  return { clock, advance: (ms: number) => (now += ms) };
}

function stats(changePercent: number, quoteVolume: number): Ticker24h {
  return { lastPrice: 10, changePercent, high: 11, low: 9, quoteVolume };
}

/**
 * A day where no coin is up, so there is no Featured Coin and all 16 are in
 * the grid. Each coin's 24h Change and 24h Volume (USDT) are distinct.
 */
const redDay: Evaluation = {
  featured: null,
  evaluatedAt: EVALUATED_AT,
  tickers: {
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
  return { model, ...time };
}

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
          tickers: {
            ...redDay.tickers,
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
      const tickers = { ...redDay.tickers };
      delete tickers.BTCUSDT;
      delete tickers.DOGEUSDT;
      const { model } = newDashboard({ evaluation: { ...redDay, tickers } });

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
