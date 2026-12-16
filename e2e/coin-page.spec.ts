import type { Page } from "@playwright/test";
import {
  coinCard,
  expect,
  featuredCard,
  stat,
  test,
} from "./fixtures";
import { redDay, solLeads } from "./markets";

/** The Coin Page's header: the coin, its Featured state, price and change. */
function coinHeader(page: Page) {
  return page.getByRole("region", { name: "Coin header" });
}

/** The Coin Page's 24-hour stats. */
function dayStats(page: Page) {
  return page.getByRole("region", { name: "24-hour stats" });
}

test("a ticker in another case redirects to the Coin Page's lowercase address", async ({
  page,
  request,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);

  const redirect = await request.get("/coins/Sol?range=7d", {
    maxRedirects: 0,
  });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toMatch(/\/coins\/sol\?range=7d$/);

  await page.goto("/coins/SOL");

  await expect(page).toHaveURL(/\/coins\/sol$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Solana SOL",
  );
});

test("a ticker that isn't a Tracked Coin's is not found", async ({ page }) => {
  const response = await page.goto("/coins/foo");

  expect(response?.status()).toBe(404);
});

test("an address whose ticker is not valid percent-encoding is not found", async ({
  request,
}) => {
  const response = await request.get("/coins/%E0");

  expect(response.status()).toBe(404);
});

test("a Coin Page has its own title and description, and shows the coin's live 24-hour stats", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);

  await page.goto("/coins/sol");

  await expect(page).toHaveTitle("Solana (SOL) · crypto-dash");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /Solana \(SOL\)/,
  );
  await expect(coinHeader(page).getByRole("heading", { level: 1 })).toHaveText(
    "Solana SOL",
  );
  // The evaluation's snapshot is shown before the stream speaks.
  await expect(stat(coinHeader(page), "Price")).toHaveText("142.37 USDT");
  await expect(stat(dayStats(page), "24h High")).toHaveText("144.10");

  // Its own socket carries only this coin's @ticker.
  await fakeBinance.waitForStream("solusdt@ticker");
  expect(fakeBinance.isSubscribed("btcusdt@ticker")).toBe(false);
  fakeBinance.sendTicker("SOLUSDT", {
    c: "150.12000000",
    P: "-2.500",
    h: "151.00000000",
    l: "129.50000000",
    v: "8432110.12000000",
    q: "2380543210.55000000",
  });

  await expect(
    page.getByRole("status", { name: "Connection Status" }),
  ).toHaveText("Live");
  await expect(stat(coinHeader(page), "Price")).toHaveText("150.12 USDT");
  await expect(stat(coinHeader(page), "24h Change")).toHaveText("−2.50%");
  await expect(stat(dayStats(page), "Price")).toHaveText("150.12 USDT");
  await expect(stat(dayStats(page), "24h Change")).toHaveText("−2.50%");
  await expect(stat(dayStats(page), "24h High")).toHaveText("151.00");
  await expect(stat(dayStats(page), "24h Low")).toHaveText("129.50");
  await expect(stat(dayStats(page), "24h Volume")).toHaveText("2.4B USDT");
});

test("clicking a Coin Card opens its Coin Page", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/");
  await fakeBinance.waitForStream("btcusdt@ticker");

  await coinCard(page, "Bitcoin BTC").click();

  await expect(page).toHaveURL(/\/coins\/btc$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bitcoin BTC",
  );
  await expect(stat(dayStats(page), "Price")).toHaveText("47,432.18 USDT");
});

test("the Featured Card's View link opens the Featured Coin's Coin Page", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/");

  await featuredCard(page).getByRole("link", { name: "View SOL" }).click();

  await expect(page).toHaveURL(/\/coins\/sol$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Solana SOL",
  );
});

test("Back to dashboard goes to the dashboard", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/coins/eth");

  await page.getByRole("link", { name: "Back to dashboard" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "crypto-dash",
  );
});

test("the Featured Coin's Coin Page shows the Featured badge, and others don't", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);

  await page.goto("/coins/sol");
  await expect(
    coinHeader(page).getByText("Featured", { exact: true }),
  ).toBeVisible();
  await expect(
    coinHeader(page).getByText(/^Biggest 24h gain as of \d\d:\d\d$/),
  ).toBeVisible();

  await page.goto("/coins/btc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bitcoin BTC",
  );
  await expect(coinHeader(page).getByText("Featured", { exact: true })).toHaveCount(0);
});

test("a delisted Tracked Coin still gets its Coin Page, its stats missing after 15 s", async ({
  page,
  fakeBinance,
}) => {
  const withoutSol = Object.fromEntries(
    Object.entries(redDay).filter(([symbol]) => symbol !== "SOLUSDT"),
  );
  fakeBinance.setTickers(withoutSol);
  await page.clock.install();

  const response = await page.goto("/coins/sol");
  expect(response?.status()).toBe(200);
  await fakeBinance.waitForStream("solusdt@ticker");
  await expect(stat(dayStats(page), "Price")).toContainText("Loading");

  await page.clock.runFor(15_000);

  await expect(stat(dayStats(page), "Price")).toContainText("No data");
  await expect(stat(coinHeader(page), "Price")).toContainText("No data");
});

test("a crash in the 24-hour stats replaces only them", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.addInitScript(() => {
    (window as { __cryptoDashFault?: string }).__cryptoDashFault =
      "24-hour stats";
  });

  await page.goto("/coins/sol");

  await expect(
    page.getByRole("alert").filter({ hasText: "24-hour stats" }),
  ).toBeVisible();
  await expect(dayStats(page)).toHaveCount(0);
  await expect(stat(coinHeader(page), "Price")).toHaveText("142.37 USDT");
  await expect(
    page.getByRole("link", { name: "Back to dashboard" }),
  ).toBeVisible();
});
