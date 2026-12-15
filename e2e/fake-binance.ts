import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocketServer, type WebSocket } from "ws";

/**
 * The port the fake Binance listens on, `FAKE_BINANCE_PORT` or 4010. The
 * app under test is started with its Binance base URLs pointing here (see
 * playwright.config.ts).
 */
export const FAKE_BINANCE_PORT = Number(process.env.FAKE_BINANCE_PORT || 4010);
export const FAKE_BINANCE_WS_URL = `ws://127.0.0.1:${FAKE_BINANCE_PORT}`;
export const FAKE_BINANCE_REST_URL = `http://127.0.0.1:${FAKE_BINANCE_PORT}`;

/** The fields of a `@ticker` payload a test usually cares about. */
export type TickerFields = {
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

type Subscriber = { socket: WebSocket; streams: Set<string> };

/** The fields of a Candle (kline) a test sets: open time and prices. */
export type CandleFields = {
  /** Open time, epoch ms. */
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
};

/** Candle intervals in Binance's notation, in ms. */
const INTERVAL_MS: Record<string, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "30m": 30 * 60_000,
  "1h": 60 * 60_000,
  "4h": 4 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

/**
 * A test-controlled stand-in for Binance: the REST 24-hour ticker
 * (`/api/v3/ticker/24hr?symbol=...`) and Candles (`/api/v3/klines`), and
 * the combined-stream WebSocket (`/stream?streams=a/b/...`). It speaks
 * Binance's wire shapes, answers SUBSCRIBE / UNSUBSCRIBE, and pushes only
 * the messages a test sends.
 */
export class FakeBinance {
  private readonly subscribers = new Set<Subscriber>();
  private readonly waiters = new Set<() => void>();
  private tickers: Readonly<Record<string, TickerFields>> = {};
  private restUnreachable = false;
  private candleHistoryFails = false;
  /** The Symbol of every 24-hour ticker request received, in order. */
  readonly tickerRequests: string[] = [];
  /** The Symbol of every Candle history request received, in order. */
  readonly candleRequests: string[] = [];
  /** The Symbol and interval of every Candle history request, in order. */
  readonly candleHistoryRequests: { symbol: string; interval: string }[] = [];
  /** How many sockets have connected, refused ones aside. */
  connections = 0;

  private constructor(
    private readonly server: Server,
    private readonly wss: WebSocketServer,
  ) {
    server.on("request", (request, response) =>
      this.handleRest(request, response),
    );
    wss.on("connection", (socket, request) => {
      const url = new URL(request.url ?? "/", "http://fake-binance");
      const streams = new Set(
        url.searchParams.get("streams")?.split("/").filter(Boolean) ?? [],
      );
      const subscriber = { socket, streams };
      this.connections++;
      this.subscribers.add(subscriber);
      socket.on("close", () => this.subscribers.delete(subscriber));
      socket.on("message", (raw) => this.handleRequest(subscriber, String(raw)));
      this.notifyWaiters();
    });
  }

  static async start(port = FAKE_BINANCE_PORT): Promise<FakeBinance> {
    // REST requests are answered by `handleRest`.
    const server = createServer();
    const gate = { refusing: false, refusals: 0 };
    const wss = new WebSocketServer({
      server,
      path: "/stream",
      // Refuses with 451, as Binance refuses visitors from some regions.
      verifyClient: (_, accept) => {
        if (gate.refusing) gate.refusals++;
        accept(!gate.refusing, 451);
      },
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", resolve);
    });
    const fake = new FakeBinance(server, wss);
    fake.gate = gate;
    return fake;
  }

  /** Whether new sockets are refused; shared with the server's handshake. */
  private gate = { refusing: false, refusals: 0 };

  /** How many sockets have been refused. */
  get refusals(): number {
    return this.gate.refusals;
  }

  /** Cuts every open socket abruptly, with no close frame. */
  dropConnections(): void {
    for (const { socket } of this.subscribers) socket.terminate();
  }

  /** Refuses new sockets until `acceptConnections()`. */
  refuseConnections(): void {
    this.gate.refusing = true;
  }

  acceptConnections(): void {
    this.gate.refusing = false;
  }

  get port(): number {
    return (this.server.address() as AddressInfo).port;
  }

  /**
   * Sets the 24-hour ticker the REST API serves for each Symbol. A Symbol
   * left out is answered like a delisted one: 400 "Invalid symbol."
   */
  setTickers(tickers: Readonly<Record<string, TickerFields>>): void {
    this.tickers = tickers;
  }

  /** Makes the REST API unreachable: every request's connection drops. */
  setRestUnreachable(unreachable: boolean): void {
    this.restUnreachable = unreachable;
  }

  /** Makes every Candle history request fail with a 500. */
  setCandleHistoryFails(fails: boolean): void {
    this.candleHistoryFails = fails;
  }

  /**
   * Moves the market's clock on by `ms`: Candle histories served from now
   * on end that much later, as if time had passed since the app last
   * fetched one.
   */
  advanceMarket(ms: number): void {
    this.marketOffsetMs += ms;
  }

  private marketOffsetMs = 0;

  /** Whether a connected client is subscribed to `stream` now. */
  isSubscribed(stream: string): boolean {
    return [...this.subscribers].some((s) => s.streams.has(stream));
  }

  /** Resolves once a connected client is subscribed to `stream`. */
  async waitForStream(stream: string, timeoutMs = 10_000): Promise<void> {
    const subscribed = () => this.isSubscribed(stream);
    if (subscribed()) return;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters.delete(check);
        reject(new Error(`no client subscribed to ${stream} in ${timeoutMs} ms`));
      }, timeoutMs);
      const check = () => {
        if (!subscribed()) return;
        clearTimeout(timer);
        this.waiters.delete(check);
        resolve();
      };
      this.waiters.add(check);
    });
  }

  /** Pushes a `<symbol>@ticker` message, in Binance's wire shape. */
  sendTicker(symbol: string, fields: TickerFields): void {
    const now = Date.now();
    this.send(`${symbol.toLowerCase()}@ticker`, {
      e: "24hrTicker",
      E: now,
      s: symbol,
      p: "0.00000000",
      w: fields.c,
      x: fields.c,
      Q: "0.01000000",
      b: fields.c,
      B: "1.00000000",
      a: fields.c,
      A: "1.00000000",
      o: fields.c,
      O: now - 86_400_000,
      C: now,
      F: 1,
      L: 2,
      n: 1,
      ...fields,
    });
  }

  /** Pushes a `<symbol>@kline_<interval>` message, in Binance's wire shape. */
  sendCandle(symbol: string, interval: string, fields: CandleFields): void {
    const intervalMs = INTERVAL_MS[interval];
    this.send(`${symbol.toLowerCase()}@kline_${interval}`, {
      e: "kline",
      E: Date.now(),
      s: symbol,
      k: {
        t: fields.t,
        T: fields.t + intervalMs - 1,
        s: symbol,
        i: interval,
        f: 1,
        L: 2,
        o: fields.o,
        c: fields.c,
        h: fields.h,
        l: fields.l,
        v: "100.00000000",
        n: 1,
        x: false,
        q: "10000.00000000",
        V: "50.00000000",
        Q: "5000.00000000",
        B: "0",
      },
    });
  }

  /** Pushes `data` on `stream` to every client subscribed to it. */
  send(stream: string, data: unknown): void {
    const message = JSON.stringify({ stream, data });
    for (const { socket, streams } of this.subscribers) {
      if (streams.has(stream)) socket.send(message);
    }
  }

  async stop(): Promise<void> {
    for (const { socket } of this.subscribers) socket.terminate();
    await new Promise<void>((resolve) => this.wss.close(() => resolve()));
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  private handleRest(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? "/", "http://fake-binance");
    if (
      url.pathname !== "/api/v3/ticker/24hr" &&
      url.pathname !== "/api/v3/klines"
    ) {
      response.writeHead(404).end();
      return;
    }
    if (this.restUnreachable) {
      request.socket.destroy();
      return;
    }
    if (url.pathname === "/api/v3/klines") {
      this.handleCandles(url, response);
      return;
    }
    const symbol = url.searchParams.get("symbol") ?? "";
    this.tickerRequests.push(symbol);
    const fields = this.tickers[symbol];
    if (!fields) {
      response
        .writeHead(400, { "content-type": "application/json" })
        .end(JSON.stringify({ code: -1121, msg: "Invalid symbol." }));
      return;
    }
    const now = Date.now();
    response.writeHead(200, { "content-type": "application/json" }).end(
      JSON.stringify({
        symbol,
        priceChange: "0.00000000",
        priceChangePercent: fields.P,
        weightedAvgPrice: fields.c,
        prevClosePrice: fields.c,
        lastPrice: fields.c,
        lastQty: "0.01000000",
        bidPrice: fields.c,
        bidQty: "1.00000000",
        askPrice: fields.c,
        askQty: "1.00000000",
        openPrice: fields.c,
        highPrice: fields.h,
        lowPrice: fields.l,
        volume: fields.v,
        quoteVolume: fields.q,
        openTime: now - 86_400_000,
        closeTime: now,
        firstId: 1,
        lastId: 2,
        count: 1,
      }),
    );
  }

  /**
   * Answers `GET /api/v3/klines?symbol=...&interval=...&limit=...` like
   * Binance: the most recent `limit` Candles, oldest first, the last one
   * still open. They wave gently around the Symbol's 24-hour ticker price.
   */
  private handleCandles(url: URL, response: ServerResponse) {
    const symbol = url.searchParams.get("symbol") ?? "";
    this.candleRequests.push(symbol);
    this.candleHistoryRequests.push({
      symbol,
      interval: url.searchParams.get("interval") ?? "",
    });
    if (this.candleHistoryFails) {
      response
        .writeHead(500, { "content-type": "application/json" })
        .end(JSON.stringify({ code: -1001, msg: "Internal error." }));
      return;
    }
    const intervalMs = INTERVAL_MS[url.searchParams.get("interval") ?? ""];
    const fields = this.tickers[symbol];
    if (!fields || !intervalMs) {
      response
        .writeHead(400, { "content-type": "application/json" })
        .end(JSON.stringify({ code: -1121, msg: "Invalid symbol." }));
      return;
    }
    const limit = Number(url.searchParams.get("limit") ?? 500);
    const price = Number(fields.c);
    const at = (i: number) => price * (1 + 0.01 * Math.sin(i / 6));
    const now = Date.now() + this.marketOffsetMs;
    const currentOpen = Math.floor(now / intervalMs) * intervalMs;
    const klines = Array.from({ length: limit }, (_, i) => {
      const openTime = currentOpen - (limit - 1 - i) * intervalMs;
      const open = at(i);
      const close = at(i + 1);
      return [
        openTime,
        open.toFixed(8),
        (Math.max(open, close) * 1.002).toFixed(8),
        (Math.min(open, close) * 0.998).toFixed(8),
        close.toFixed(8),
        "100.00000000",
        openTime + intervalMs - 1,
        "10000.00000000",
        1,
        "50.00000000",
        "5000.00000000",
        "0",
      ];
    });
    response
      .writeHead(200, { "content-type": "application/json" })
      .end(JSON.stringify(klines));
  }

  private handleRequest(subscriber: Subscriber, raw: string) {
    let request: { method?: unknown; params?: unknown; id?: unknown };
    try {
      request = JSON.parse(raw);
    } catch {
      subscriber.socket.send(JSON.stringify({ code: 3, msg: "Invalid JSON" }));
      return;
    }
    const params = Array.isArray(request.params) ? request.params : [];
    if (request.method === "SUBSCRIBE") {
      for (const stream of params) subscriber.streams.add(String(stream));
    } else if (request.method === "UNSUBSCRIBE") {
      for (const stream of params) subscriber.streams.delete(String(stream));
    }
    subscriber.socket.send(JSON.stringify({ result: null, id: request.id ?? null }));
    this.notifyWaiters();
  }

  private notifyWaiters() {
    for (const check of [...this.waiters]) check();
  }
}
