import type { Page } from "@playwright/test";
import type { FakeBinance } from "./fake-binance";
import {
  candleChart,
  coinCard,
  expect,
  featuredCard,
  resetEvaluation,
  stat,
  test,
} from "./fixtures";
import { dogeLeads, solLeads, ticker } from "./markets";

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

/**
 * Runs the page's clock for `ms`, with a market message every few seconds
 * so the feed never looks stalled and the socket stays up.
 */
async function runKeepingTheFeedAlive(
  page: Page,
  fake: FakeBinance,
  ms: number,
) {
  const step = 5_000;
  const bitcoinPrice = stat(coinCard(page, "Bitcoin BTC"), "Price");
  for (let n = 0; n * step < ms; n++) {
    const cents = n % 2 === 0 ? "19" : "18";
    fake.sendTicker("BTCUSDT", ticker(`47432.${cents}000000`, "1.204"));
    await expect(bitcoinPrice).toHaveText(`47,432.${cents} USDT`);
    await page.clock.runFor(step);
  }
}
