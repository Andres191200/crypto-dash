import {
  test as base,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { expect } from "@playwright/test";
import { FakeBinance } from "./fake-binance";
import { ticker } from "./markets";

export { expect };

/**
 * Every test runs against a fresh fake Binance, so the page never talks to
 * the real one and each test controls exactly what the stream delivers.
 * The app's server keeps one evaluation for every visitor, so each test
 * also clears it: the next page load evaluates this test's fake Binance.
 */
export const test = base.extend<{ fakeBinance: FakeBinance }>({
  fakeBinance: [
    async ({ request }, use) => {
      const fake = await FakeBinance.start();
      await resetEvaluation(request);
      await use(fake);
      await fake.stop();
    },
    { auto: true },
  ],
});

/** Drops the app server's cached evaluation (a test-only route). */
export async function resetEvaluation(request: APIRequestContext) {
  const response = await request.post("/api/e2e/reset-evaluation");
  if (!response.ok()) {
    throw new Error(`resetting the evaluation failed: ${response.status()}`);
  }
}

/** The Featured Card, the full-width card presenting the Featured Coin. */
export function featuredCard(page: Page): Locator {
  return page.getByRole("region", { name: "Featured Card" });
}

/** The Featured Card's Candle chart. */
export function candleChart(page: Page): Locator {
  return featuredCard(page).getByRole("figure", { name: /Candle chart/ });
}

/** The Coin Card of the coin whose card heading reads e.g. "Solana SOL". */
export function coinCard(page: Page, heading: string): Locator {
  return page
    .getByRole("list", { name: "Coin Cards" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { level: 2, name: heading }) });
}

/** The value shown for one stat (e.g. "Price") on a card. */
export function stat(card: Locator, label: string): Locator {
  return card
    .getByRole("term")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator("xpath=following-sibling::dd[1]");
}

/**
 * Runs the page's clock for `ms`, with a market message every few seconds
 * so the feed never looks stalled and the socket stays up.
 */
export async function runKeepingTheFeedAlive(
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
