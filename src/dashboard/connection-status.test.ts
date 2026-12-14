import { describe, expect, test } from "vitest";
import {
  createDashboardModel,
  type Clock,
  type DashboardModel,
} from "@/dashboard/dashboard-model";
import { trackedCoins } from "@/tracked-coins";

/** A clock the test moves by hand. */
function fakeClock(start = 1_796_931_840_000) {
  let now = start;
  const clock: Clock = { now: () => now };
  return { clock, advance: (ms: number) => (now += ms) };
}

/** A combined-stream `@ticker` message exactly as Binance sends it. */
const btcTicker = JSON.stringify({
  stream: "btcusdt@ticker",
  data: {
    e: "24hrTicker",
    E: 1796931854018,
    s: "BTCUSDT",
    p: "-2456.31000000",
    P: "-4.924",
    w: "48720.77603426",
    x: "49888.80000000",
    c: "47432.18000000",
    Q: "0.04410000",
    b: "47432.17000000",
    B: "2.60642000",
    a: "47432.18000000",
    A: "2.66551000",
    o: "49888.49000000",
    h: "50642.12000000",
    l: "47182.44000000",
    v: "34953.04805000",
    q: "1702939625.75890240",
    O: 1796845454007,
    C: 1796931854007,
    F: 7005982135,
    L: 7011908392,
    n: 5926258,
  },
});

function newDashboard() {
  const time = fakeClock();
  const model = createDashboardModel({ coins: trackedCoins, clock: time.clock });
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
  /**
   * Lets time pass until the model asks for a socket again; returns how
   * long that took.
   */
  const waitForReconnect = () => {
    const start = time.clock.now();
    while (model.view().socket === null) {
      const at = model.nextTickAt();
      if (at === null) throw new Error("no reconnect is due");
      time.advance(Math.max(0, at - time.clock.now()));
      model.tick();
    }
    return time.clock.now() - start;
  };
  /** Fails every reconnect attempt until the status is Disconnected. */
  const failUntilDisconnected = () => {
    while (model.view().connection.status !== "disconnected") {
      waitForReconnect();
      model.socketClosed();
    }
  };
  return { model, pass, waitForReconnect, failUntilDisconnected, ...time };
}

const status = (model: DashboardModel) => model.view().connection.status;

describe("Connection Status", () => {
  test("until the first socket opens, the status is Connecting, with data dimmed", () => {
    const { model } = newDashboard();

    expect(model.view().connection).toEqual({
      status: "connecting",
      dimmed: true,
      stillConnecting: false,
    });

    model.socketOpened();

    expect(model.view().connection).toEqual({ status: "live", dimmed: false, stillConnecting: false });
  });

  test("a first socket that fails to open is still Connecting, not Reconnecting, and is retried after 1 s", () => {
    const { model, waitForReconnect } = newDashboard();

    model.socketClosed();

    expect(status(model)).toBe("connecting");
    expect(model.view().socket).toBeNull();
    expect(waitForReconnect()).toBe(1_000);
    expect(status(model)).toBe("connecting");
  });

  test("an open socket with messages flowing is Live, with data not dimmed", () => {
    const { model, pass } = newDashboard();

    model.socketOpened();
    for (let second = 0; second < 60; second++) {
      model.receive(btcTicker);
      pass(1_000);
    }

    expect(model.view().connection).toEqual({ status: "live", dimmed: false, stillConnecting: false });
  });

  test("a close moves the status to Reconnecting, dims card data and lets the socket go", () => {
    const { model } = newDashboard();
    model.socketOpened();
    model.receive(btcTicker);

    model.socketClosed();

    expect(model.view().connection).toEqual({
      status: "reconnecting",
      dimmed: true,
      stillConnecting: false,
    });
    expect(model.view().socket).toBeNull();
  });

  test("reconnect attempts back off 1, 2, 4, 8, 16 s, capped at 30 s, each with a fresh socket", () => {
    const { model, waitForReconnect } = newDashboard();
    model.socketOpened();
    model.socketClosed();

    const waits: number[] = [];
    const attempts = new Set<number>();
    for (let i = 0; i < 7; i++) {
      waits.push(waitForReconnect());
      attempts.add(model.view().socket!.attempt);
      model.socketClosed();
    }

    expect(waits).toEqual([1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000]);
    expect(attempts.size).toBe(7);
  });

  test("after 30 s of failing to reconnect, the status is Disconnected", () => {
    const { model, pass } = newDashboard();
    model.socketOpened();
    model.socketClosed();

    pass(29_999);
    expect(status(model)).toBe("reconnecting");

    pass(1);
    expect(model.view().connection).toEqual({
      status: "disconnected",
      dimmed: true,
      stillConnecting: false,
    });
  });

  test("a visitor whose connection fails 5 times in a row is Disconnected before 30 s pass", () => {
    const { model, waitForReconnect, clock } = newDashboard();
    const loadedAt = clock.now();

    // The page's first socket never opens, nor do the next three.
    for (let i = 0; i < 4; i++) {
      model.socketClosed();
      expect(status(model)).toBe("connecting");
      waitForReconnect();
    }
    model.socketClosed();

    expect(status(model)).toBe("disconnected");
    expect(clock.now() - loadedAt).toBeLessThan(30_000);
  });

  test("while Disconnected, retries run every 30 s and a successful open returns to Live", () => {
    const { model, waitForReconnect, failUntilDisconnected } = newDashboard();
    model.socketOpened();
    model.socketClosed();
    failUntilDisconnected();

    const waits = [waitForReconnect()];
    model.socketClosed();
    waits.push(waitForReconnect());

    model.socketOpened();

    expect(waits).toEqual([30_000, 30_000]);
    expect(model.view().connection).toEqual({ status: "live", dimmed: false, stillConnecting: false });
  });

  test("after recovering, the next drop backs off from 1 s again", () => {
    const { model, waitForReconnect, failUntilDisconnected } = newDashboard();
    model.socketOpened();
    model.socketClosed();
    failUntilDisconnected();
    waitForReconnect();
    model.socketOpened();

    model.socketClosed();

    expect(status(model)).toBe("reconnecting");
    expect(waitForReconnect()).toBe(1_000);
  });

  test("an open socket that receives no message for 10 s is a drop", () => {
    const { model, pass } = newDashboard();
    model.socketOpened();
    model.receive(btcTicker);

    pass(9_999);
    expect(status(model)).toBe("live");
    expect(model.view().socket).not.toBeNull();

    pass(1);
    expect(status(model)).toBe("reconnecting");
    expect(model.view().socket).toBeNull();
  });

  test("any message, even one that is not market data, keeps the socket from stalling", () => {
    const { model, pass } = newDashboard();
    model.socketOpened();

    pass(6_000);
    model.receive(JSON.stringify({ result: null, id: 1 }));
    pass(6_000);

    expect(status(model)).toBe("live");
  });

  test("one socket's failure counts once, however often it is reported", () => {
    const { model } = newDashboard();
    model.socketOpened();

    // e.g. an error, then the close that follows it
    for (let i = 0; i < 5; i++) model.socketClosed();

    expect(status(model)).toBe("reconnecting");
  });

  test("a socket that has not opened 10 s after it was asked for is a failed attempt", () => {
    const { model, pass } = newDashboard();

    pass(10_000);

    expect(status(model)).toBe("connecting");
    expect(model.view().socket).toBeNull();
  });

  test("while a reconnect is pending, reconnecting now asks for a fresh socket at once", () => {
    const { model, failUntilDisconnected } = newDashboard();
    model.socketOpened();
    model.socketClosed();
    failUntilDisconnected();
    expect(model.view().socket).toBeNull();

    model.reconnectNow();

    expect(model.view().socket).not.toBeNull();
    model.socketOpened();
    expect(status(model)).toBe("live");
  });

  test("reconnecting now does nothing while a socket is held", () => {
    const { model } = newDashboard();
    model.socketOpened();
    const before = model.view();

    model.reconnectNow();

    expect(model.view()).toBe(before);
  });
});

describe("a slow first connection", () => {
  test("after 5 s still Connecting, the page says it is still connecting, until the socket opens", () => {
    const { model, pass } = newDashboard();

    pass(4_999);
    expect(model.view().connection.stillConnecting).toBe(false);

    pass(1);
    expect(model.view().connection).toEqual({
      status: "connecting",
      dimmed: true,
      stillConnecting: true,
    });

    model.socketOpened();
    expect(model.view().connection.stillConnecting).toBe(false);
  });

  test("a drop after being Live is Reconnecting, never still connecting", () => {
    const { model, pass } = newDashboard();
    model.socketOpened();
    model.socketClosed();

    pass(10_000);

    expect(model.view().connection).toEqual({
      status: "reconnecting",
      dimmed: true,
      stillConnecting: false,
    });
  });
});

describe("how old the prices are", () => {
  test("before any data there are no prices to date", () => {
    const { model } = newDashboard();

    expect(model.view().pricesAsOf).toBeNull();
  });

  test("the prices date from the last live ticker, which a drop keeps", () => {
    const { model, pass, clock } = newDashboard();
    model.socketOpened();
    model.receive(btcTicker);
    const lastTicker = clock.now();

    pass(1_000);
    model.socketClosed();
    pass(40_000);

    expect(status(model)).toBe("disconnected");
    expect(model.view().pricesAsOf).toBe(lastTicker);
  });
});
