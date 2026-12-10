/**
 * `path` under a configured base URL, which may or may not end in a slash,
 * e.g. `joinUrl("https://data-api.binance.vision/", "/api/v3/klines")`.
 */
export function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/$/, "")}${path}`;
}
