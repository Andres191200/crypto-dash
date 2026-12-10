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

/**
 * Whether the server runs for end-to-end tests (`E2E=1`). Only then are
 * the test-only hooks live: the route that drops the cached evaluation and
 * the switch that crashes a section on purpose. In production they are
 * inert.
 */
export function e2eHooksEnabled(): boolean {
  return process.env.E2E === "1";
}
