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
  return { model, pass, waitForReconnect, ...time };
}

const status = (model: DashboardModel) => model.view().connection.status;

describe("Connection Status", () => {
  test("an open socket with messages flowing is Live, with data not dimmed", () => {
    const { model, pass } = newDashboard();

    model.socketOpened();
    for (let second = 0; second < 60; second++) {
      model.receive(btcTicker);
      pass(1_000);
    }

    expect(model.view().connection).toEqual({ status: "live", dimmed: false });
  });

  test("a close moves the status to Reconnecting, dims card data and lets the socket go", () => {
    const { model } = newDashboard();
    model.socketOpened();
    model.receive(btcTicker);

    model.socketClosed();

    expect(model.view().connection).toEqual({
      status: "reconnecting",
      dimmed: true,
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
    });
  });

  test("a visitor whose connection fails 5 times in a row is Disconnected before 30 s pass", () => {
    const { model, waitForReconnect, clock } = newDashboard();
    const loadedAt = clock.now();

    // The page's first socket never opens, nor do the next three.
    for (let i = 0; i < 4; i++) {
      model.socketClosed();
      expect(status(model)).toBe("reconnecting");
      waitForReconnect();
    }
    model.socketClosed();

    expect(status(model)).toBe("disconnected");
    expect(clock.now() - loadedAt).toBeLessThan(30_000);
  });
});
