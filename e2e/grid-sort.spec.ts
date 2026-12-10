import type { Page } from "@playwright/test";
import type { FakeBinance, TickerFields } from "./fake-binance";
import { expect, featuredCard, test } from "./fixtures";
import { ticker } from "./markets";

/**
 * A market where SOL is the top gainer, so it is the Featured Coin, and
 * every other coin's 24h Change is distinct.
 */
const solLeads: Record<string, TickerFields> = {
  BTCUSDT: ticker("47432.18000000", "-0.500"),
  ETHUSDT: ticker("2510.40000000", "-2.100"),
  BNBUSDT: ticker("612.30000000", "-1.200"),
  SOLUSDT: ticker("142.37000000", "7.810"),
  XRPUSDT: ticker("0.52310000", "-0.900"),
  DOGEUSDT: ticker("0.17345000", "3.200"),
  ADAUSDT: ticker("0.45120000", "-4.400"),
  TRXUSDT: ticker("0.12010000", "-0.100"),
  AVAXUSDT: ticker("27.12000000", "-5.000"),
  LINKUSDT: ticker("14.21000000", "-2.700"),
  DOTUSDT: ticker("5.81000000", "-3.900"),
  LTCUSDT: ticker("84.12000000", "1.500"),
  SUIUSDT: ticker("1.21000000", "-7.200"),
  NEARUSDT: ticker("4.81000000", "-2.200"),
  ATOMUSDT: ticker("4.21000000", "-1.800"),
  UNIUSDT: ticker("7.12000000", "-0.300"),
};

/** The headings of the Coin Cards in the grid, e.g. "Solana SOL". */
function gridCoins(page: Page) {
  return page
    .getByRole("list", { name: "Coin Cards" })
    .getByRole("heading", { level: 2 });
}

function sortSelect(page: Page) {
  return page.getByRole("combobox", { name: "Sort by" });
}

function directionToggle(page: Page) {
  return page.getByRole("button", { name: /^Sort direction/ });
}

/**
 * Opens the dashboard and waits until it is interactive: the page opens its
 * stream only once hydrated, so input before then could be lost.
 */
async function openDashboard(
  page: Page,
  fakeBinance: FakeBinance,
  path = "/",
) {
  await page.goto(path);
  await fakeBinance.waitForStream("btcusdt@ticker");
}

/** The coins matching "o" (SOL is featured), by 24h Change, lowest first. */
const MATCHING_O_BY_CHANGE_ASC = [
  "Cardano ADA",
  "Polkadot DOT",
  "NEAR Protocol NEAR",
  "Cosmos ATOM",
  "Bitcoin BTC",
  "TRON TRX",
  "Litecoin LTC",
  "Dogecoin DOGE",
];

test.beforeEach(({ fakeBinance }) => {
  fakeBinance.setTickers(solLeads);
});

test("a URL with q, sort and dir opened fresh shows the same grid", async ({
  page,
  fakeBinance,
}) => {
  await openDashboard(page, fakeBinance, "/?q=o&sort=change&dir=asc");

  await expect(gridCoins(page)).toHaveText(MATCHING_O_BY_CHANGE_ASC);
  await expect(sortSelect(page)).toHaveValue("change");
  await expect(directionToggle(page)).toHaveAccessibleName(
    "Sort direction: low to high",
  );
  await expect(
    featuredCard(page).getByRole("heading", { level: 2 }),
  ).toHaveText("Solana SOL");
});

test("a URL with q, sort and dir applies on the first paint", async ({
  page,
}) => {
  // Without the app's JavaScript bundles the page never hydrates: it shows
  // only what the server rendered.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/?q=o&sort=change&dir=asc");

  await expect(gridCoins(page)).toHaveText(MATCHING_O_BY_CHANGE_ASC);
});

test("picking a sort applies it at once and keeps it in the URL", async ({
  page,
  fakeBinance,
}) => {
  await openDashboard(page, fakeBinance);
  await expect(directionToggle(page)).toBeDisabled();

  await sortSelect(page).selectOption("name");

  await expect(page).toHaveURL(/\?sort=name&dir=asc$/);
  await expect(gridCoins(page).first()).toHaveText("Avalanche AVAX");

  await directionToggle(page).click();

  await expect(page).toHaveURL(/\?sort=name&dir=desc$/);
  await expect(directionToggle(page)).toHaveAccessibleName(
    "Sort direction: Z to A",
  );
  await expect(gridCoins(page).first()).toHaveText("XRP XRP");
  await expect(
    featuredCard(page).getByRole("heading", { level: 2 }),
  ).toHaveText("Solana SOL");

  await sortSelect(page).selectOption("default");

  await expect(page).toHaveURL(/\/$/);
  await expect(gridCoins(page).first()).toHaveText("Bitcoin BTC");

  // Each change is a history entry.
  await page.goBack();

  await expect(page).toHaveURL(/\?sort=name&dir=desc$/);
  await expect(sortSelect(page)).toHaveValue("name");
  await expect(gridCoins(page).first()).toHaveText("XRP XRP");
});

test("sorted by 24h Change, the grid re-sorts on its own after a minute", async ({
  page,
  fakeBinance,
}) => {
  await page.clock.install();
  await openDashboard(page, fakeBinance, "/?sort=change&dir=desc");
  await expect(gridCoins(page).first()).toHaveText("Dogecoin DOGE");

  fakeBinance.sendTicker("UNIUSDT", ticker("7.50000000", "5.000"));
  await expect(
    page.getByRole("listitem").filter({ hasText: "+5.00%" }),
  ).toBeVisible();

  // The order holds while it is being read...
  await expect(gridCoins(page).first()).toHaveText("Dogecoin DOGE");

  // ...until a minute has passed.
  await page.clock.runFor(60_000);

  await expect(gridCoins(page).first()).toHaveText("Uniswap UNI");
});
