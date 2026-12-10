import type { Page } from "@playwright/test";
import type { FakeBinance, TickerFields } from "./fake-binance";
import { expect, featuredCard, test } from "./fixtures";

/** A 24-hour ticker for a coin trading at `price` with a 24h Change. */
function ticker(price: string, changePercent: string): TickerFields {
  return {
    c: price,
    P: changePercent,
    h: price,
    l: price,
    v: "1000000.00000000",
    q: "250000000.00000000",
  };
}

const TICKERS = [
  "BTC",
  "ETH",
  "BNB",
  "SOL",
  "XRP",
  "DOGE",
  "ADA",
  "TRX",
  "AVAX",
  "LINK",
  "DOT",
  "LTC",
  "SUI",
  "NEAR",
  "ATOM",
  "UNI",
];

/** A market where SOL is the only coin up, so it is the Featured Coin. */
const solLeads: Record<string, TickerFields> = {
  ...Object.fromEntries(
    TICKERS.map((coin) => [`${coin}USDT`, ticker("10.00000000", "-1.500")]),
  ),
  SOLUSDT: ticker("142.37000000", "7.810"),
};

function searchBox(page: Page) {
  return page.getByRole("searchbox", { name: "Search coins" });
}

/** The headings of the Coin Cards in the grid, e.g. "Solana SOL". */
function gridCoins(page: Page) {
  return page
    .getByRole("list", { name: "Coin Cards" })
    .getByRole("heading", { level: 2 });
}

/**
 * Opens the dashboard and waits until it is interactive: the page opens its
 * stream only once hydrated, so typing before then could be lost.
 */
async function openDashboard(page: Page, fakeBinance: FakeBinance) {
  await page.goto("/");
  await fakeBinance.waitForStream("btcusdt@ticker");
}

test.beforeEach(({ fakeBinance }) => {
  fakeBinance.setTickers(solLeads);
});

test("the toolbar sits between the Featured Card and the grid", async ({
  page,
}) => {
  await page.goto("/");

  const featured = await featuredCard(page).boundingBox();
  const toolbar = await page
    .getByRole("group", { name: "Grid toolbar" })
    .boundingBox();
  const grid = await page
    .getByRole("list", { name: "Coin Cards" })
    .boundingBox();

  expect(featured!.y + featured!.height).toBeLessThanOrEqual(toolbar!.y);
  expect(toolbar!.y + toolbar!.height).toBeLessThanOrEqual(grid!.y);
});

test("searching filters the grid, never the Featured Card, and lives in the URL", async ({
  page,
  fakeBinance,
}) => {
  await openDashboard(page, fakeBinance);
  const featured = featuredCard(page);
  await expect(featured.getByRole("heading", { level: 2 })).toHaveText(
    "Solana SOL",
  );

  await searchBox(page).fill("coin");

  await expect(gridCoins(page)).toHaveText([
    "Bitcoin BTC",
    "Dogecoin DOGE",
    "Litecoin LTC",
  ]);
  await expect(page).toHaveURL(/\?q=coin$/);
  await expect(featured.getByRole("heading", { level: 2 })).toHaveText(
    "Solana SOL",
  );

  await searchBox(page).fill("solana");

  await expect(gridCoins(page)).toHaveCount(0);
  await expect(page.getByText("SOL is featured above")).toBeVisible();
  await expect(featured).toBeVisible();

  await searchBox(page).fill("pepe");

  await expect(page.getByText("No coins match")).toBeVisible();
  await expect(featured).toBeVisible();
});

test("back and forward step through searches", async ({
  page,
  fakeBinance,
}) => {
  await page.clock.install();
  await openDashboard(page, fakeBinance);

  await searchBox(page).fill("doge");
  await expect(page).toHaveURL(/\?q=doge$/);
  // A pause in typing: the next search is a new history entry.
  await page.clock.runFor(2_000);
  await searchBox(page).fill("bitcoin");
  await expect(page).toHaveURL(/\?q=bitcoin$/);
  await expect(gridCoins(page)).toHaveText(["Bitcoin BTC"]);

  await page.goBack();

  await expect(page).toHaveURL(/\?q=doge$/);
  await expect(searchBox(page)).toHaveValue("doge");
  await expect(gridCoins(page)).toHaveText(["Dogecoin DOGE"]);

  await page.goBack();

  await expect(page).toHaveURL(/\/$/);
  await expect(searchBox(page)).toHaveValue("");
  await expect(gridCoins(page)).toHaveCount(15);

  await page.goForward();

  await expect(searchBox(page)).toHaveValue("doge");
  await expect(gridCoins(page)).toHaveText(["Dogecoin DOGE"]);
});

test("typing a search adds one history entry, not one per keystroke", async ({
  page,
  fakeBinance,
}) => {
  await openDashboard(page, fakeBinance);

  await searchBox(page).pressSequentially("sol");
  await expect(page).toHaveURL(/\?q=sol$/);

  await page.goBack();

  await expect(page).toHaveURL(/\/$/);
  await expect(searchBox(page)).toHaveValue("");
});

test("a URL with q applies the search on the first paint", async ({
  page,
}) => {
  // Without the app's JavaScript bundles the page never hydrates: it shows
  // only what the server rendered.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/?q=Doge");

  await expect(searchBox(page)).toHaveValue("Doge");
  await expect(gridCoins(page)).toHaveText(["Dogecoin DOGE"]);
  await expect(
    featuredCard(page).getByRole("heading", { level: 2 }),
  ).toHaveText("Solana SOL");
});
