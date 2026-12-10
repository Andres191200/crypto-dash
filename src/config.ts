/**
 * Deployment configuration, read from the environment. Read it only in
 * request-time server code: values read while prerendering are baked into
 * the build, and tests point a built app at a fake Binance.
 */

/** Base URL of Binance's public Spot market-data REST API. */
export function binanceRestUrl(): string {
  return process.env.BINANCE_REST_URL || "https://data-api.binance.vision";
}

/** Base URL of Binance's public Spot market-data WebSocket streams. */
export function binanceWsUrl(): string {
  return process.env.BINANCE_WS_URL || "wss://data-stream.binance.vision";
}
