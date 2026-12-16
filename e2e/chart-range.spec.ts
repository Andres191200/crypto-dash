import type { Page } from "@playwright/test";
import { FAKE_BINANCE_REST_URL } from "./fake-binance";
import { coinCard, expect, stat, test } from "./fixtures";
import { solLeads } from "./markets";

/** How a screen reader names each Chart Range. */
const spokenRange: Record<string, string> = {
  "1D": "1 day",
  "7D": "7 days",
  "1M": "1 month",
  "1Y": "1 year",
};

/** The Coin Page's Candle chart. */
function coinChart(page: Page) {
  return page
    .getByRole("region", { name: "Candle chart" })
    .getByRole("figure", { name: /Candle chart/ });
}

/** The Coin Page's Chart Range choice, e.g. "7D". */
function rangeChoice(page: Page, label: string) {
  return page
    .getByRole("group", { name: "Chart Range" })
    .getByRole("radio", { name: spokenRange[label], exact: true });
}

/** Picks a Chart Range as a visitor does, by clicking its label. */
async function selectRange(page: Page, label: string) {
  await page
    .getByRole("group", { name: "Chart Range" })
    .getByText(label, { exact: true })
    .click();
}

/** The Coin Page's 24-hour stats. */
function dayStats(page: Page) {
  return page.getByRole("region", { name: "24-hour stats" });
}

/** Every request the browser makes, by URL. */
function browserRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  return urls;
}

/** The open time of the current Candle at an interval of `ms`. */
function currentOpen(ms: number): number {
  return Math.floor(Date.now() / ms) * ms;
}

test("clicking a Coin Card opens its Coin Page with the 1D chart, kept live, and TradingView's attribution", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/?interval=5m");
  await fakeBinance.waitForStream("btcusdt@ticker");

  await coinCard(page, "Bitcoin BTC").click();

  // The dashboard's Candle interval doesn't carry over.
  await expect(page).toHaveURL(/\/coins\/btc$/);
  await expect(rangeChoice(page, "1D")).toBeChecked();
  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "96");
  await expect(coinChart(page)).toHaveAccessibleName(
    "Bitcoin Candle chart, last 24 hours, one Candle every 15 minutes",
  );
  await expect(
    coinChart(page).getByRole("link", { name: "Charting by TradingView" }),
  ).toHaveAttribute("href", /tradingview\.com/);
  // At 1D the 24-hour stats tell the range's story; there are no others.
  await expect(page.getByText("1D Change")).toHaveCount(0);

  await fakeBinance.waitForStream("btcusdt@kline_15m");
  fakeBinance.sendCandle("BTCUSDT", "15m", {
    t: currentOpen(15 * 60_000),
    o: "47400.00000000",
    h: "47500.00000000",
    l: "47300.00000000",
    c: "47450.50000000",
  });
  await expect(coinChart(page).locator("figcaption")).toHaveText(
    "Current Candle: open 47,400.00, high 47,500.00, low 47,300.00, close 47,450.50 USDT",
  );
});

test("a shared link's Chart Range is on the first paint", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  // Without the app's JavaScript bundles the page never hydrates or opens
  // the stream: it shows only what the server rendered.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());

  await page.goto("/coins/sol?range=1y");

  await expect(rangeChoice(page, "1Y")).toBeChecked();
  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "365");
  await expect(coinChart(page)).toHaveAccessibleName(
    "Solana Candle chart, last 365 days, one Candle every 1 day",
  );
  await expect(stat(page.locator("main"), "1Y Change")).toHaveText(
    /^[+−]\d+\.\d\d%$/,
  );
});

test("choosing 7D shows 168 hourly Candles from our server, on the same socket, with range=7d in the URL; back returns to 1D", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  const requests = browserRequests(page);
  await page.goto("/coins/sol");
  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "96");
  await fakeBinance.waitForStream("solusdt@kline_15m");

  await selectRange(page, "7D");

  await expect(page).toHaveURL(/\/coins\/sol\?range=7d$/);
  await expect(rangeChoice(page, "7D")).toBeChecked();
  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "168");
  await expect(coinChart(page)).toHaveAccessibleName(
    "Solana Candle chart, last 7 days, one Candle every 1 hour",
  );
  // The Chart Range stats sit below the 24-hour stats.
  const rangeStats = page.getByRole("region", { name: "7D stats" });
  await expect(stat(rangeStats, "7D Change")).toHaveText(/^[+−]\d+\.\d\d%$/);
  await expect(stat(rangeStats, "7D High")).toHaveText(/^\d+\.\d\d$/);
  await expect(stat(rangeStats, "7D Low")).toHaveText(/^\d+\.\d\d$/);
  // Re-subscribed on the same connection.
  await fakeBinance.waitForStream("solusdt@kline_1h");
  await expect
    .poll(() => fakeBinance.isSubscribed("solusdt@kline_15m"))
    .toBe(false);
  expect(fakeBinance.connections).toBe(1);
  // The history came from our server, which asked Binance; the browser
  // never did.
  expect(fakeBinance.candleHistoryRequests).toContainEqual({
    symbol: "SOLUSDT",
    interval: "1h",
  });
  expect(requests.some((url) => url.includes("/api/candles?"))).toBe(true);
  expect(requests.some((url) => url.startsWith(FAKE_BINANCE_REST_URL))).toBe(
    false,
  );

  // Live hourly Candles update the chart.
  fakeBinance.sendCandle("SOLUSDT", "1h", {
    t: currentOpen(HOUR),
    o: "142.37000000",
    h: "143.00000000",
    l: "142.00000000",
    c: "142.90000000",
  });
  await expect(coinChart(page).locator("figcaption")).toHaveText(
    "Current Candle: open 142.37, high 143.00, low 142.00, close 142.90 USDT",
  );

  await page.goBack();

  await expect(page).toHaveURL(/\/coins\/sol$/);
  await expect(rangeChoice(page, "1D")).toBeChecked();
  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "96");
  await expect(rangeStats).toHaveCount(0);
  await fakeBinance.waitForStream("solusdt@kline_15m");
  expect(fakeBinance.connections).toBe(1);

  await page.goForward();

  await expect(page).toHaveURL(/\/coins\/sol\?range=7d$/);
  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "168");
});

const HOUR = 60 * 60_000;

for (const { range, label, interval, ms, count } of [
  { range: "1m", label: "1M", interval: "4h", ms: 4 * HOUR, count: 180 },
  { range: "1y", label: "1Y", interval: "1d", ms: 24 * HOUR, count: 365 },
]) {
  test(`at ${label} the chart holds ${count} Candles of ${interval}, and the current one updates live`, async ({
    page,
    fakeBinance,
  }) => {
    fakeBinance.setTickers(solLeads);
    await page.goto(`/coins/sol?range=${range}`);

    await expect(rangeChoice(page, label)).toBeChecked();
    await expect(coinChart(page)).toHaveAttribute(
      "data-candle-count",
      String(count),
    );
    await fakeBinance.waitForStream(`solusdt@kline_${interval}`);
    fakeBinance.sendCandle("SOLUSDT", interval, {
      t: currentOpen(ms),
      o: "140.00000000",
      h: "150.25000000",
      l: "120.50000000",
      c: "148.75000000",
    });

    await expect(coinChart(page).locator("figcaption")).toHaveText(
      "Current Candle: open 140.00, high 150.25, low 120.50, close 148.75 USDT",
    );
    await expect(coinChart(page)).toHaveAttribute(
      "data-candle-count",
      String(count),
    );
    // The live Candle reaches the Chart Range's high and low.
    await expect(stat(page.locator("main"), `${label} High`)).toHaveText(
      "150.25",
    );
    await expect(stat(page.locator("main"), `${label} Low`)).toHaveText(
      "120.50",
    );
  });
}

test("an unknown range reads as 1D", async ({ page, fakeBinance }) => {
  fakeBinance.setTickers(solLeads);

  await page.goto("/coins/sol?range=5y");

  await expect(rangeChoice(page, "1D")).toBeChecked();
  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "96");
});

test("a failed Candle history shows Chart unavailable while the stats still show, and is not cached", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  fakeBinance.setCandleHistoryFails(true);

  await page.goto("/coins/sol?range=7d");

  await expect(page.getByText("Chart unavailable")).toBeVisible();
  await expect(coinChart(page)).toHaveCount(0);
  await expect(stat(dayStats(page), "Price")).toHaveText("142.37 USDT");
  await expect(stat(page.locator("main"), "7D Change")).toContainText(
    "No data",
  );

  fakeBinance.setCandleHistoryFails(false);
  await page.reload();

  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "168");
});

test("a Chart Range whose history fails shows Chart unavailable, and Try again loads it", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/coins/sol");
  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "96");

  fakeBinance.setCandleHistoryFails(true);
  await selectRange(page, "1M");
  await expect(page.getByText("Chart unavailable")).toBeVisible();

  fakeBinance.setCandleHistoryFails(false);
  await page.getByRole("button", { name: "Try again" }).click();

  await expect(coinChart(page)).toHaveAttribute("data-candle-count", "180");
});

test("a crash in the Candle chart replaces only it", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.addInitScript(() => {
    (window as { __cryptoDashFault?: string }).__cryptoDashFault =
      "Candle chart";
  });

  await page.goto("/coins/sol");

  await expect(
    page.getByRole("alert").filter({ hasText: "Candle chart" }),
  ).toBeVisible();
  await expect(coinChart(page)).toHaveCount(0);
  await expect(stat(dayStats(page), "Price")).toHaveText("142.37 USDT");
});
