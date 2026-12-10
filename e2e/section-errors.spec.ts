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

test("a crash in the grid replaces only the grid, and the Featured Card keeps working", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await injectFault(page, "Coin Card grid");
  await page.goto("/");

  await expect(sectionFallback(page, "Coin Card grid")).toBeVisible();
  await expect(page.getByRole("list", { name: "Coin Cards" })).toHaveCount(0);

  const featured = featuredCard(page);
  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "96");
  await fakeBinance.waitForStream("solusdt@ticker");
  fakeBinance.sendTicker("SOLUSDT", {
    c: "143.50000000",
    P: "8.660",
    h: "144.10000000",
    l: "131.02000000",
    v: "8432110.12000000",
    q: "1180543210.55000000",
  });
  await expect(stat(featured, "Price")).toHaveText("143.50 USDT");
});

test("an error outside both sections shows the error page, and its Reload brings the dashboard back", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await breakWebSocketOnce(page);
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Something went wrong" }),
  ).toBeVisible();
  await expect(featuredCard(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Reload" }).click();

  await expect(candleChart(page)).toHaveAttribute("data-candle-count", "96");
  await expect(page.getByRole("list", { name: "Coin Cards" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Something went wrong" }),
  ).toHaveCount(0);
});

/**
 * Makes the browser refuse to open a WebSocket, on the first page load
 * only: the dashboard's market stream, outside both sections, crashes as it
 * opens. A reload finds WebSockets working again.
 */
async function breakWebSocketOnce(page: Page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("webSocketBroken")) return;
    sessionStorage.setItem("webSocketBroken", "yes");
    window.WebSocket = class {
      constructor() {
        throw new Error("WebSocket is unavailable");
      }
    } as unknown as typeof WebSocket;
  });
}

/**
 * Makes one section of the page throw as it renders, through the app's
 * test-only fault switch (src/components/section-boundary.tsx).
 */
async function injectFault(page: Page, section: string) {
  await page.addInitScript((section) => {
    (window as { __cryptoDashFault?: string }).__cryptoDashFault = section;
  }, section);
}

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
