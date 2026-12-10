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

/**
 * A test-controlled stand-in for Binance: the REST 24-hour ticker
 * (`/api/v3/ticker/24hr?symbol=...`) and the combined-stream WebSocket
 * (`/stream?streams=a/b/...`). It speaks Binance's wire shapes, answers
 * SUBSCRIBE / UNSUBSCRIBE, and pushes only the messages a test sends.
 */
export class FakeBinance {
  private readonly subscribers = new Set<Subscriber>();
  private readonly waiters = new Set<() => void>();
  private tickers: Readonly<Record<string, TickerFields>> = {};
  private restUnreachable = false;
  /** The Symbol of every 24-hour ticker request received, in order. */
  readonly tickerRequests: string[] = [];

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
      this.subscribers.add(subscriber);
      socket.on("close", () => this.subscribers.delete(subscriber));
      socket.on("message", (raw) => this.handleRequest(subscriber, String(raw)));
      this.notifyWaiters();
    });
  }

  static async start(port = FAKE_BINANCE_PORT): Promise<FakeBinance> {
    // REST requests are answered by `handleRest`.
    const server = createServer();
    const gate = { refusing: false };
    const wss = new WebSocketServer({
      server,
      path: "/stream",
      // Refuses with 451, as Binance refuses visitors from some regions.
      verifyClient: (_, accept) => accept(!gate.refusing, 451),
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
  private gate = { refusing: false };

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

  /** Resolves once a connected client is subscribed to `stream`. */
  async waitForStream(stream: string, timeoutMs = 10_000): Promise<void> {
    const subscribed = () =>
      [...this.subscribers].some((s) => s.streams.has(stream));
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
    if (url.pathname !== "/api/v3/ticker/24hr") {
      response.writeHead(404).end();
      return;
    }
    if (this.restUnreachable) {
      request.socket.destroy();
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
