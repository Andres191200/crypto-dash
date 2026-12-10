import type { Page } from "@playwright/test";
import {
  candleChart,
  coinCard,
  expect,
  featuredCard,
  stat,
  test,
} from "./fixtures";
import { solLeads } from "./markets";

test("a crash in the Candle chart replaces only the Featured Card, and the grid keeps updating live", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await breakChartSizing(page);
  await page.goto("/");

  await expect(sectionFallback(page, "Featured Card")).toBeVisible();
  await expect(featuredCard(page)).toHaveCount(0);
  await expect(candleChart(page)).toHaveCount(0);

  await fakeBinance.waitForStream("btcusdt@ticker");
  fakeBinance.sendTicker("BTCUSDT", {
    c: "48000.00000000",
    P: "1.500",
    h: "48200.00000000",
    l: "46900.00000000",
    v: "21000.00000000",
    q: "1000000000.00000000",
  });
  await expect(stat(coinCard(page, "Bitcoin BTC"), "Price")).toHaveText(
    "48,000.00 USDT",
  );
});

/**
 * Breaks the browser's ResizeObserver, which the Candle chart, its only
 * user on the page, needs to size itself: the chart crashes as it is
 * created.
 */
async function breakChartSizing(page: Page) {
  await page.addInitScript(() => {
    window.ResizeObserver = class {
      constructor() {
        throw new Error("ResizeObserver is unavailable");
      }
    } as unknown as typeof ResizeObserver;
  });
}

/** The compact fallback a crashed section shows in its place. */
function sectionFallback(page: Page, section: string) {
  return page.getByRole("alert").filter({ hasText: section });
}
