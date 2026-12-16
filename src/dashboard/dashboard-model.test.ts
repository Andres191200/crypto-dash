import { describe, expect, test } from "vitest";
import {
  createDashboardModel,
  type Clock,
  type CoinCardView,
} from "@/dashboard/dashboard-model";
import { trackedCoins, type Ticker } from "@/tracked-coins";

/** A clock the test moves by hand. */
function fakeClock(start = 1_796_931_840_000) {
  let now = start;
  const clock: Clock = { now: () => now };
  return { clock, advance: (ms: number) => (now += ms) };
}

type TickerFields = {
  /** Last price. */
  c: string;
  /** 24h Change percent. */
  P: string;
  /** 24h high. */
  h: string;
  /** 24h low. */
  l: string;
  /** Base volume. */
  v: string;
  /** Quote volume (USDT). */
  q: string;
};

/**
 * A combined-stream `@ticker` message exactly as Binance sends it, with
 * every field of the wire shape present.
 */
function tickerMessage(symbol: string, fields: TickerFields): string {
  return JSON.stringify({
    stream: `${symbol.toLowerCase()}@ticker`,
    data: {
      e: "24hrTicker",
      E: 1796931854018,
      s: symbol,
      p: "-2456.31000000",
      w: "48720.77603426",
      x: "49888.80000000",
      Q: "0.04410000",
      b: fields.c,
      B: "2.60642000",
      a: fields.c,
      A: "2.66551000",
      o: "49888.49000000",
      O: 1796845454007,
      C: 1796931854007,
      F: 7005982135,
      L: 7011908392,
      n: 5926258,
      ...fields,
    },
  });
}

const btcTicker = tickerMessage("BTCUSDT", {
  c: "47432.18000000",
  P: "-4.924",
  h: "50642.12000000",
  l: "47182.44000000",
  v: "34953.04805000",
  q: "1702939625.75890240",
});

function card(cards: readonly CoinCardView[], ticker: Ticker): CoinCardView {
  const found = cards.find((c) => c.coin.ticker === ticker);
  if (!found) throw new Error(`no Coin Card for ${ticker}`);
  return found;
}

function newDashboard({
  logUnreadable = () => {},
}: { logUnreadable?: (raw: string) => void } = {}) {
  const time = fakeClock();
  const model = createDashboardModel({
    coins: trackedCoins,
    clock: time.clock,
    logUnreadable,
  });
  return { model, ...time };
}

describe("Coin Card stats from @ticker messages", () => {
  test("a @ticker message fills its Coin Card with formatted stats", () => {
    const { model } = newDashboard();

    model.receive(btcTicker);

    expect(card(model.view().grid.cards, "BTC").data).toEqual({
      state: "present",
      stats: {
        price: "47,432.18",
        change: "−4.92%",
        direction: "down",
        high: "50,642.12",
        low: "47,182.44",
        volume: "1.7B",
      },
    });
  });

  test("a rising coin's 24h Change is signed with a plus and reads as up", () => {
    const { model } = newDashboard();

    model.receive(
      tickerMessage("SOLUSDT", {
        c: "142.37000000",
        P: "3.205",
        h: "144.10000000",
        l: "136.02000000",
        v: "8432110.12000000",
        q: "1180543210.55000000",
      }),
    );

    const { stats } = presentStats(model.view().grid.cards, "SOL");
    expect(stats.change).toBe("+3.21%");
    expect(stats.direction).toBe("up");
  });

  test("an unchanged coin's 24h Change is unsigned and reads as flat", () => {
    const { model } = newDashboard();

    model.receive(
      tickerMessage("LTCUSDT", {
        c: "84.12000000",
        P: "0.000",
        h: "85.00000000",
        l: "83.50000000",
        v: "120000.00000000",
        q: "10094400.00000000",
      }),
    );

    const { stats } = presentStats(model.view().grid.cards, "LTC");
    expect(stats.change).toBe("0.00%");
    expect(stats.direction).toBe("flat");
  });

  test("24h Volume is the quote volume in USDT, never the base volume", () => {
    const { model } = newDashboard();

    model.receive(
      tickerMessage("ETHUSDT", {
        c: "2510.40000000",
        P: "1.000",
        h: "2550.00000000",
        l: "2480.00000000",
        v: "412345.00000000",
        q: "1034567890.00000000",
      }),
    );

    expect(presentStats(model.view().grid.cards, "ETH").stats.volume).toBe(
      "1.0B",
    );
  });

  test("small volumes stay compact", () => {
    const { model } = newDashboard();

    model.receive(
      tickerMessage("ATOMUSDT", {
        c: "4.21000000",
        P: "-0.500",
        h: "4.30000000",
        l: "4.15000000",
        v: "220000.00000000",
        q: "948200.00000000",
      }),
    );

    expect(presentStats(model.view().grid.cards, "ATOM").stats.volume).toBe(
      "948.2K",
    );
  });

  test("a newer @ticker message replaces the Coin Card's stats", () => {
    const { model } = newDashboard();
    model.receive(btcTicker);

    model.receive(
      tickerMessage("BTCUSDT", {
        c: "47500.00000000",
        P: "-4.700",
        h: "50642.12000000",
        l: "47182.44000000",
        v: "34960.00000000",
        q: "1703000000.00000000",
      }),
    );

    expect(presentStats(model.view().grid.cards, "BTC").stats.price).toBe(
      "47,500.00",
    );
  });
});

describe("Coin Card data states", () => {
  test("every Coin Card is loading until its first message arrives", () => {
    const { model } = newDashboard();

    const cards = model.view().grid.cards;

    expect(cards.map((c) => c.coin.ticker)).toEqual(
      trackedCoins.map((coin) => coin.ticker),
    );
    expect(cards.every((c) => c.data.state === "loading")).toBe(true);
  });

  test("a Coin Card still waiting 15 s after the page loads is missing", () => {
    const { model, advance } = newDashboard();
    model.receive(btcTicker);

    advance(14_999);
    model.tick();
    expect(card(model.view().grid.cards, "ETH").data.state).toBe("loading");

    advance(1);
    model.tick();
    expect(card(model.view().grid.cards, "ETH").data.state).toBe("missing");
    expect(card(model.view().grid.cards, "BTC").data.state).toBe("present");
  });

  test("a missing Coin Card becomes present when its data arrives late", () => {
    const { model, advance } = newDashboard();
    advance(20_000);
    model.tick();
    expect(card(model.view().grid.cards, "BTC").data.state).toBe("missing");

    model.receive(btcTicker);

    expect(card(model.view().grid.cards, "BTC").data.state).toBe("present");
  });

  test("ticked only when it asks, the model turns loading Coin Cards missing on time", () => {
    const { model, clock, advance } = newDashboard();
    const loadedAt = clock.now();

    while (card(model.view().grid.cards, "ETH").data.state === "loading") {
      const at = model.nextTickAt();
      if (at === null) throw new Error("the model asked for no tick");
      advance(at - clock.now());
      model.tick();
    }

    expect(clock.now()).toBe(loadedAt + 15_000);
  });
});

describe("unreadable messages", () => {
  const btcData = JSON.parse(btcTicker).data;

  test.each([
    ["text that is not JSON", "not json {"],
    ["JSON that is not an object", "42"],
    ["a stream message without data", JSON.stringify({ stream: "btcusdt@ticker" })],
    [
      "a @ticker message with a price that is not a number",
      JSON.stringify({ stream: "btcusdt@ticker", data: { ...btcData, c: "abc" } }),
    ],
    [
      "a @ticker message with a missing field",
      JSON.stringify({ stream: "btcusdt@ticker", data: { ...btcData, q: undefined } }),
    ],
    [
      "a @ticker message for a Symbol that is not tracked",
      JSON.stringify({ stream: "foousdt@ticker", data: { ...btcData, s: "FOOUSDT" } }),
    ],
    [
      "a message of an unknown stream event",
      JSON.stringify({ stream: "btcusdt@trade", data: { e: "trade", s: "BTCUSDT" } }),
    ],
  ])("%s is discarded and the view is unchanged", (_, raw) => {
    const log: unknown[] = [];
    const { model } = newDashboard({ logUnreadable: (m) => log.push(m) });
    model.receive(btcTicker);
    const before = model.view();

    model.receive(raw);

    expect(model.view()).toBe(before);
    expect(log).toHaveLength(1);
  });

  test.each([
    ["a SUBSCRIBE response", JSON.stringify({ result: null, id: 1 })],
    [
      "an error response",
      JSON.stringify({ code: 2, msg: "Invalid request: unknown method" }),
    ],
    [
      "a server shutdown notice",
      JSON.stringify({
        stream: "!serverShutdown",
        data: { e: "serverShutdown", E: 1770123456789, T: 1770124000000 },
      }),
    ],
  ])("%s is ignored without being reported as unreadable", (_, raw) => {
    const log: unknown[] = [];
    const { model } = newDashboard({ logUnreadable: (m) => log.push(m) });
    const before = model.view();

    model.receive(raw);

    expect(model.view()).toBe(before);
    expect(log).toEqual([]);
  });
});

describe("watching the view", () => {
  test("subscribers are told each time the view changes, and only then", () => {
    const { model, advance } = newDashboard();
    const seen: string[] = [];
    model.subscribe(() =>
      seen.push(card(model.view().grid.cards, "ETH").data.state),
    );

    model.receive("not json {");
    advance(15_000);
    model.tick();
    model.tick();
    model.receive(
      tickerMessage("ETHUSDT", {
        c: "2510.40000000",
        P: "1.000",
        h: "2550.00000000",
        l: "2480.00000000",
        v: "412345.00000000",
        q: "1034567890.00000000",
      }),
    );

    expect(seen).toEqual(["missing", "present"]);
  });

  test("an unsubscribed listener is no longer told", () => {
    const { model } = newDashboard();
    let calls = 0;
    const unsubscribe = model.subscribe(() => calls++);

    unsubscribe();
    model.receive(btcTicker);

    expect(calls).toBe(0);
  });
});

describe("price precision adapts to the price's magnitude", () => {
  test.each([
    // [ticker, Binance price, shown price]
    ["BTC", "47432.18000000", "47,432.18"],
    ["ETH", "2510.40000000", "2,510.40"],
    ["SOL", "142.37000000", "142.37"],
    ["LINK", "13.45600000", "13.46"],
    ["DOT", "4.12300000", "4.123"],
    ["XRP", "2.31040000", "2.310"],
    ["ADA", "0.71230000", "0.7123"],
    ["DOGE", "0.17345000", "0.1735"],
    ["TRX", "0.04812000", "0.04812"],
    ["UNI", "0.00123456", "0.001235"],
  ] as const)("%s at %s USDT is shown as %s", (ticker, price, shown) => {
    const { model } = newDashboard();

    model.receive(
      tickerMessage(`${ticker}USDT`, {
        c: price,
        P: "1.000",
        h: price,
        l: price,
        v: "1000.00000000",
        q: "1000000.00000000",
      }),
    );

    const { stats } = presentStats(model.view().grid.cards, ticker);
    expect(stats.price).toBe(shown);
    expect(stats.high).toBe(shown);
    expect(stats.low).toBe(shown);
  });
});

function presentStats(cards: readonly CoinCardView[], ticker: Ticker) {
  const { data } = card(cards, ticker);
  if (data.state !== "present") {
    throw new Error(`${ticker} card is ${data.state}, not present`);
  }
  return data;
}
