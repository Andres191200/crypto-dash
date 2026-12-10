import { FAKE_BINANCE_REST_URL } from "./fake-binance";
import {
  candleChart,
  expect,
  featuredCard,
  resetEvaluation,
  runKeepingTheFeedAlive,
  stat,
  test,
} from "./fixtures";
import { dogeLeads, solLeads } from "./markets";

const FIFTEEN_MINUTES = 15 * 60_000;

test("the Candle chart is drawn with TradingView's attribution, and its current Candle updates live", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/");

  const chart = candleChart(page);
  await expect(chart.locator(".tv-lightweight-charts canvas").first()).toBeVisible();
  await expect(
    chart.getByRole("link", { name: "Charting by TradingView" }),
  ).toHaveAttribute("href", /tradingview\.com/);
  await expect(chart).toHaveAttribute("data-candle-count", "96");

  await fakeBinance.waitForStream("solusdt@kline_15m");
  // The fake's history ends with the Candle open now.
  const currentOpen = Math.floor(Date.now() / FIFTEEN_MINUTES) * FIFTEEN_MINUTES;
  fakeBinance.sendCandle("SOLUSDT", "15m", {
    t: currentOpen,
    o: "142.37000000",
    h: "145.20000000",
    l: "141.00000000",
    c: "144.85000000",
  });
  await expect(chart.locator("figcaption")).toHaveText(
    "Current Candle: open 142.37, high 145.20, low 141.00, close 144.85 USDT",
  );

  fakeBinance.sendCandle("SOLUSDT", "15m", {
    t: currentOpen + FIFTEEN_MINUTES,
    o: "144.85000000",
    h: "145.00000000",
    l: "144.10000000",
    c: "144.20000000",
  });
  await expect(chart.locator("figcaption")).toHaveText(
    "Current Candle: open 144.85, high 145.00, low 144.10, close 144.20 USDT",
  );
  // Still the last 24 hours.
  await expect(chart).toHaveAttribute("data-candle-count", "96");
});

test("a live Candle after missed ones fills the gap with fresh Candle history from our server", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  const browserToBinanceRest: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(FAKE_BINANCE_REST_URL)) {
      browserToBinanceRest.push(request.url());
    }
  });
  await page.goto("/");

  const chart = candleChart(page);
  await expect(chart).toHaveAttribute("data-candle-count", "96");
  await fakeBinance.waitForStream("solusdt@kline_15m");

  // The market has moved on three Candles since the evaluation's history
  // was fetched, e.g. it was served from the cache.
  fakeBinance.advanceMarket(3 * FIFTEEN_MINUTES);
  const currentOpen = Math.floor(Date.now() / FIFTEEN_MINUTES) * FIFTEEN_MINUTES;
  fakeBinance.sendCandle("SOLUSDT", "15m", {
    t: currentOpen + 3 * FIFTEEN_MINUTES,
    o: "144.85000000",
    h: "145.00000000",
    l: "144.10000000",
    c: "144.20000000",
  });
  await expect(chart.locator("figcaption")).toHaveText(
    "Current Candle: open 144.85, high 145.00, low 144.10, close 144.20 USDT",
  );

  // Without the two missed Candles the last 24 hours would hold 94.
  await expect(chart).toHaveAttribute("data-candle-count", "96");
  await expect(chart.locator("figcaption")).toHaveText(
    "Current Candle: open 144.85, high 145.00, low 144.10, close 144.20 USDT",
  );
  expect(fakeBinance.candleHistoryRequests).toEqual([
    { symbol: "SOLUSDT", interval: "15m" },
    { symbol: "SOLUSDT", interval: "15m" },
  ]);
  // Our server asked Binance; the browser never did.
  expect(browserToBinanceRest).toEqual([]);
});

test("when the Candle history fails, the Featured Card shows its stats with Chart unavailable, and that is not cached", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  fakeBinance.setCandleHistoryFails(true);
  await page.goto("/");

  const featured = featuredCard(page);
  await expect(featured.getByRole("heading", { level: 2 })).toHaveText(
    "Solana SOL",
  );
  await expect(featured.getByText("Chart unavailable")).toBeVisible();
  await expect(candleChart(page)).toHaveCount(0);
  await expect(stat(featured, "Price")).toHaveText("142.37 USDT");
  await expect(stat(featured, "24h Change")).toHaveText("+7.81%");
  // The market is evaluated once, even though the result is not cached.
  expect(fakeBinance.tickerRequests).toHaveLength(16);
  expect(fakeBinance.candleRequests).toEqual(["SOLUSDT"]);

  fakeBinance.setCandleHistoryFails(false);
  await page.reload();

  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "96");
  await expect(featured.getByText("Chart unavailable")).toHaveCount(0);
});

test("a new Featured Coin switches the @kline subscription on the same socket", async ({
  page,
  request,
  fakeBinance,
}) => {
  await page.clock.install();
  fakeBinance.setTickers(solLeads);
  await page.goto("/");
  await fakeBinance.waitForStream("solusdt@kline_15m");

  // The next evaluation finds DOGE leading; the open tab picks it up.
  fakeBinance.setTickers(dogeLeads);
  await resetEvaluation(request);
  await runKeepingTheFeedAlive(page, fakeBinance, 5 * 60_000);

  await expect(featuredCard(page).getByRole("heading")).toHaveText(
    "Dogecoin DOGE",
  );
  await fakeBinance.waitForStream("dogeusdt@kline_15m");
  await expect.poll(() => fakeBinance.isSubscribed("solusdt@kline_15m")).toBe(false);
  expect(fakeBinance.connections).toBe(1);
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "96");
});
