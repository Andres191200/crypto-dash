import { describe, expect, test } from "vitest";
import {
  createCoinPageModel,
  type Clock,
  type Evaluation,
} from "@/coin-page/coin-page-model";
import { trackedCoins, type Ticker, type TrackedCoin } from "@/tracked-coins";

/** A clock the test moves by hand. */
function fakeClock(start = 1_796_931_840_000) {
  let now = start;
  const clock: Clock = { now: () => now };
  return { clock, advance: (ms: number) => (now += ms) };
}

function coin(ticker: Ticker): TrackedCoin {
  const found = trackedCoins.find((c) => c.ticker === ticker);
  if (!found) throw new Error(`${ticker} is not a Tracked Coin`);
  return found;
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
      p: "10.31000000",
      w: "139.77603426",
      x: "132.06000000",
      Q: "4.41000000",
      b: fields.c,
      B: "260.64200000",
      a: fields.c,
      A: "266.55100000",
      o: "132.06000000",
      O: 1796845454007,
      C: 1796931854007,
      F: 7005982135,
      L: 7011908392,
      n: 5926258,
      ...fields,
    },
  });
}

const solTicker = tickerMessage("SOLUSDT", {
  c: "142.37000000",
  P: "7.810",
  h: "144.10000000",
  l: "131.02000000",
  v: "8340212.11000000",
  q: "1180543210.55000000",
});

const EVALUATED_AT = 1_796_931_600_000;

/** An evaluation that featured SOL, with SOL's and BTC's 24h stats. */
const solFeatured: Evaluation = {
  featured: "SOL",
  evaluatedAt: EVALUATED_AT,
  stats: {
    SOLUSDT: {
      lastPrice: 139.5,
      changePercent: 5.62,
      high: 141.2,
      low: 131.02,
      quoteVolume: 1_020_400_000,
    },
    BTCUSDT: {
      lastPrice: 47432.18,
      changePercent: -4.924,
      high: 50642.12,
      low: 47182.44,
      quoteVolume: 1_702_939_625.76,
    },
  },
  candles: null,
};

function newCoinPage(
  ticker: Ticker = "SOL",
  evaluation: Evaluation | null = null,
) {
  const time = fakeClock();
  const model = createCoinPageModel({
    coin: coin(ticker),
    clock: time.clock,
    evaluation,
  });
  /** Lets `ms` pass, ticking the model whenever it asks to be ticked. */
  const pass = (ms: number) => {
    const until = time.clock.now() + ms;
    for (;;) {
      const at = model.nextTickAt();
      if (at === null || at > until) break;
      time.advance(Math.max(0, at - time.clock.now()));
      model.tick();
    }
    time.advance(until - time.clock.now());
    model.tick();
  };
  return { model, pass, ...time };
}

describe("the coin's 24-hour stats", () => {
  test("are loading, then missing after 15 s without data, then present when data arrives", () => {
    const { model, pass } = newCoinPage("SOL");
    expect(model.view().stats).toEqual({ state: "loading" });

    pass(14_999);
    expect(model.view().stats).toEqual({ state: "loading" });

    pass(1);
    expect(model.view().stats).toEqual({ state: "missing" });

    model.receive(solTicker);
    expect(model.view().stats).toEqual({
      state: "present",
      stats: {
        price: "142.37",
        change: "+7.81%",
        direction: "up",
        high: "144.10",
        low: "131.02",
        volume: "1.2B",
      },
    });
  });

  test("follow live @ticker messages, each replacing the last", () => {
    const { model } = newCoinPage("SOL");
    model.receive(solTicker);

    model.receive(
      tickerMessage("SOLUSDT", {
        c: "138.05000000",
        P: "-1.204",
        h: "144.10000000",
        l: "131.02000000",
        v: "8410212.11000000",
        q: "1190543210.55000000",
      }),
    );

    expect(model.view().stats).toEqual({
      state: "present",
      stats: {
        price: "138.05",
        change: "−1.20%",
        direction: "down",
        high: "144.10",
        low: "131.02",
        volume: "1.2B",
      },
    });
  });

  test("ignore another coin's @ticker messages", () => {
    const { model } = newCoinPage("SOL");

    model.receive(
      tickerMessage("BTCUSDT", {
        c: "47432.18000000",
        P: "-4.924",
        h: "50642.12000000",
        l: "47182.44000000",
        v: "34953.04805000",
        q: "1702939625.75890240",
      }),
    );

    expect(model.view().stats).toEqual({ state: "loading" });
  });

  test("start from the evaluation's snapshot until the live stream speaks", () => {
    const { model, pass } = newCoinPage("SOL", solFeatured);
    expect(model.view().stats).toEqual({
      state: "present",
      stats: {
        price: "139.50",
        change: "+5.62%",
        direction: "up",
        high: "141.20",
        low: "131.02",
        volume: "1.0B",
      },
    });

    pass(15_000);
    expect(model.view().stats.state).toBe("present");

    model.receive(solTicker);
    expect(model.view().stats).toMatchObject({
      state: "present",
      stats: { price: "142.37", change: "+7.81%" },
    });
  });

  test("of a coin the evaluation has no stats for, e.g. a delisted one, go missing after 15 s", () => {
    const { model, pass } = newCoinPage("UNI", solFeatured);
    expect(model.view().stats).toEqual({ state: "loading" });

    pass(15_000);

    expect(model.view().stats).toEqual({ state: "missing" });
  });
});

describe("the Featured state", () => {
  test("marks the coin as the Featured Coin, since the evaluation chose it", () => {
    const { model } = newCoinPage("SOL", solFeatured);

    expect(model.view().featured).toEqual({ since: EVALUATED_AT });
  });

  test("is absent on any other coin's page", () => {
    const { model } = newCoinPage("BTC", solFeatured);

    expect(model.view().featured).toBeNull();
  });

  test("is absent with no evaluation, or on a red day with no Featured Coin", () => {
    expect(newCoinPage("SOL", null).model.view().featured).toBeNull();
    expect(
      newCoinPage("SOL", { ...solFeatured, featured: null }).model.view()
        .featured,
    ).toBeNull();
  });

  test("follows a newer evaluation, whichever coin it features", () => {
    const { model } = newCoinPage("SOL", solFeatured);

    model.evaluate({
      ...solFeatured,
      featured: "DOGE",
      evaluatedAt: EVALUATED_AT + 30 * 60_000,
    });
    expect(model.view().featured).toBeNull();

    model.evaluate({
      ...solFeatured,
      evaluatedAt: EVALUATED_AT + 60 * 60_000,
    });
    expect(model.view().featured).toEqual({
      since: EVALUATED_AT + 60 * 60_000,
    });
  });

  test("ignores an evaluation no newer than the one it has, or none at all", () => {
    const { model } = newCoinPage("SOL", solFeatured);

    model.evaluate({ ...solFeatured, featured: "DOGE" });
    model.evaluate(null);

    expect(model.view().featured).toEqual({ since: EVALUATED_AT });
  });

  test("a newer evaluation's snapshot stands in for stats the live stream has not given", () => {
    const { model } = newCoinPage("SOL", null);

    model.evaluate(solFeatured);

    expect(model.view().stats).toMatchObject({
      state: "present",
      stats: { price: "139.50" },
    });
  });
});

describe("the Connection Status, as on the dashboard", () => {
  test("is Connecting, with data dimmed, until the socket opens and the feed speaks", () => {
    const { model } = newCoinPage("SOL");
    expect(model.view().connection).toEqual({
      status: "connecting",
      dimmed: true,
      stillConnecting: false,
    });
    expect(model.view().socket).toEqual({ attempt: 1 });

    model.socketOpened();
    model.receive(solTicker);

    expect(model.view().connection).toEqual({
      status: "live",
      dimmed: false,
      stillConnecting: false,
    });
  });

  test("after 5 s still Connecting, says so", () => {
    const { model, pass } = newCoinPage("SOL");

    pass(5_000);

    expect(model.view().connection.stillConnecting).toBe(true);
  });

  test("a drop is Reconnecting, with data dimmed, and a fresh socket is asked for after 1 s", () => {
    const { model, pass } = newCoinPage("SOL");
    model.socketOpened();
    model.receive(solTicker);

    model.socketClosed();
    expect(model.view().connection).toMatchObject({
      status: "reconnecting",
      dimmed: true,
    });
    expect(model.view().socket).toBeNull();

    pass(1_000);
    expect(model.view().socket).toEqual({ attempt: 2 });
  });

  test("after 30 s of failing to reconnect, is Disconnected", () => {
    const { model, pass } = newCoinPage("SOL");
    model.socketOpened();
    model.socketClosed();

    pass(30_000);

    expect(model.view().connection.status).toBe("disconnected");
  });

  test("while a reconnect is pending, reconnecting now asks for a fresh socket at once", () => {
    const { model } = newCoinPage("SOL");
    model.socketOpened();
    model.socketClosed();

    model.reconnectNow();

    expect(model.view().socket).toEqual({ attempt: 2 });
  });
});

describe("the streams", () => {
  test("are the coin's @ticker and, at the default 1D, its @kline_15m", () => {
    expect(newCoinPage("SOL").model.view().streams).toEqual([
      "solusdt@ticker",
      "solusdt@kline_15m",
    ]);
    expect(newCoinPage("DOGE").model.view().streams).toEqual([
      "dogeusdt@ticker",
      "dogeusdt@kline_15m",
    ]);
  });
});

describe("how old the prices are", () => {
  test("before any data there are no prices to date", () => {
    expect(newCoinPage("SOL").model.view().pricesAsOf).toBeNull();
  });

  test("the prices date from the evaluation, then from the last live @ticker", () => {
    const { model, clock, advance } = newCoinPage("SOL", solFeatured);
    expect(model.view().pricesAsOf).toBe(EVALUATED_AT);

    advance(3_000);
    model.receive(solTicker);

    expect(model.view().pricesAsOf).toBe(clock.now());
  });
});

describe("unreadable messages", () => {
  test("are discarded and logged, leaving the stats as they were", () => {
    const logged: string[] = [];
    const model = createCoinPageModel({
      coin: coin("SOL"),
      clock: fakeClock().clock,
      logUnreadable: (raw) => logged.push(raw),
    });

    model.receive("not json");

    expect(logged).toEqual(["not json"]);
    expect(model.view().stats).toEqual({ state: "loading" });
  });
});

describe("watching the view", () => {
  test("subscribers are told each time the view changes, and only then", () => {
    const { model } = newCoinPage("SOL");
    let told = 0;
    model.subscribe(() => told++);
    const before = model.view();

    model.receive(solTicker);
    expect(told).toBe(1);
    expect(model.view()).not.toBe(before);

    model.socketClosed();
    model.socketClosed();
    expect(told).toBe(2);
  });
});
