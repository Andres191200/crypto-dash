import type { Page } from "@playwright/test";
import { FAKE_BINANCE_REST_URL } from "./fake-binance";
import {
  candleChart,
  expect,
  featuredCard,
  resetEvaluation,
  runKeepingTheFeedAlive,
  test,
} from "./fixtures";
import { dogeLeads, solLeads } from "./markets";

const FIVE_MINUTES = 5 * 60_000;

/** How a screen reader names each Candle interval. */
const spokenInterval: Record<string, string> = {
  "5m": "5 minutes",
  "15m": "15 minutes",
  "30m": "30 minutes",
  "1h": "1 hour",
};

/** The Featured Card's Candle interval choice, e.g. "5m". */
function intervalChoice(page: Page, interval: string) {
  return featuredCard(page)
    .getByRole("group", { name: "Candle interval" })
    .getByRole("radio", { name: spokenInterval[interval], exact: true });
}

/** Picks a Candle interval as a visitor does, by clicking its label. */
async function selectInterval(page: Page, interval: string) {
  await featuredCard(page)
    .getByRole("group", { name: "Candle interval" })
    .getByText(interval, { exact: true })
    .click();
}

/** Every request the browser makes, by URL. */
function browserRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  return urls;
}

test("switching to 5m shows 24 hours of 5-minute Candles, from our server, on the same socket, with interval=5m in the URL", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  const requests = browserRequests(page);
  await page.goto("/");
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "96");
  await expect(intervalChoice(page, "15m")).toBeChecked();
  await fakeBinance.waitForStream("solusdt@kline_15m");

  await selectInterval(page, "5m");

  await expect(page).toHaveURL(/[?&]interval=5m(&|$)/);
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "288");
  await expect(candleChart(page)).toHaveAccessibleName(
    "Solana Candle chart, last 24 hours, one Candle every 5 minutes",
  );
  // Re-subscribed on the same connection.
  await fakeBinance.waitForStream("solusdt@kline_5m");
  await expect
    .poll(() => fakeBinance.isSubscribed("solusdt@kline_15m"))
    .toBe(false);
  expect(fakeBinance.connections).toBe(1);
  // The history came from our server, which asked Binance; the browser never did.
  expect(fakeBinance.candleHistoryRequests).toContainEqual({
    symbol: "SOLUSDT",
    interval: "5m",
  });
  expect(requests.some((url) => url.includes("/api/candles?"))).toBe(true);
  expect(requests.some((url) => url.startsWith(FAKE_BINANCE_REST_URL))).toBe(
    false,
  );

  // Live 5m Candles update the chart.
  const currentOpen = Math.floor(Date.now() / FIVE_MINUTES) * FIVE_MINUTES;
  fakeBinance.sendCandle("SOLUSDT", "5m", {
    t: currentOpen + FIVE_MINUTES,
    o: "142.37000000",
    h: "143.00000000",
    l: "142.00000000",
    c: "142.90000000",
  });
  await expect(candleChart(page).locator("figcaption")).toHaveText(
    "Current Candle: open 142.37, high 143.00, low 142.00, close 142.90 USDT",
  );
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "288");

  // Back to 15m: the default interval leaves the URL plain.
  await selectInterval(page, "15m");
  await expect(page).not.toHaveURL(/interval=/);
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "96");
});

test("a shared link with interval=1h shows 24 hours of hourly Candles", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/?interval=1h");

  await expect(intervalChoice(page, "1h")).toBeChecked();
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "24");
  await fakeBinance.waitForStream("solusdt@kline_1h");
  expect(fakeBinance.isSubscribed("solusdt@kline_15m")).toBe(false);
});

test("our server caches each coin and interval's history for every visitor", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/?interval=30m");
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "48");

  await page.reload();
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "48");
  await selectInterval(page, "15m");
  await selectInterval(page, "30m");
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "48");

  expect(
    fakeBinance.candleHistoryRequests.filter((r) => r.interval === "30m"),
  ).toEqual([{ symbol: "SOLUSDT", interval: "30m" }]);
});

test("when an interval's history fails, the chart shows Chart unavailable", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/");
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "96");

  fakeBinance.setCandleHistoryFails(true);
  await selectInterval(page, "1h");

  await expect(featuredCard(page).getByText("Chart unavailable")).toBeVisible();
  await expect(candleChart(page)).toHaveCount(0);
  await expect(intervalChoice(page, "1h")).toBeChecked();
});

test("an unavailable chart can be tried again, and draws once the history loads", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  fakeBinance.setCandleHistoryFails(true);
  await page.goto("/?interval=1h");
  const tryAgain = featuredCard(page).getByRole("button", { name: "Try again" });
  await expect(tryAgain).toBeVisible();

  fakeBinance.setCandleHistoryFails(false);
  await tryAgain.click();

  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "24");
  await expect(featuredCard(page).getByText("Chart unavailable")).toHaveCount(0);
});

test("the interval is kept when the Featured Coin changes", async ({
  page,
  request,
  fakeBinance,
}) => {
  await page.clock.install();
  fakeBinance.setTickers(solLeads);
  await page.goto("/?interval=5m");
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "288");

  // The next evaluation finds DOGE leading; the open tab picks it up.
  fakeBinance.setTickers(dogeLeads);
  await resetEvaluation(request);
  await runKeepingTheFeedAlive(page, fakeBinance, 5 * 60_000);

  await expect(featuredCard(page).getByRole("heading")).toHaveText(
    "Dogecoin DOGE",
  );
  await expect(intervalChoice(page, "5m")).toBeChecked();
  await expect(page).toHaveURL(/[?&]interval=5m(&|$)/);
  await expect(candleChart(page)).toHaveAccessibleName(
    "Dogecoin Candle chart, last 24 hours, one Candle every 5 minutes",
  );
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "288");
  await fakeBinance.waitForStream("dogeusdt@kline_5m");
  expect(fakeBinance.connections).toBe(1);
});
