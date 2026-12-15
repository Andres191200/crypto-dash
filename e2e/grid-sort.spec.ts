import type { Page } from "@playwright/test";
import type { FakeBinance, TickerFields } from "./fake-binance";
import { expect, featuredCard, test } from "./fixtures";
import { ticker } from "./markets";

/**
 * A market where SOL is up the most, so it is the Featured Coin, and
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

/** The SortSelect's trigger, which keeps focus while its list is open. */
function sortSelect(page: Page) {
  return page.getByRole("combobox", { name: "Sort by" });
}

/** The SortSelect's list of sort criteria, shown while it is open. */
function sortCriteria(page: Page) {
  return page.getByRole("listbox", { name: "Sort by" });
}

/** Picks a sort criterion, e.g. "Name", with the mouse. */
async function pickSort(page: Page, criterion: string) {
  await sortSelect(page).click();
  await sortCriteria(page).getByRole("option", { name: criterion }).click();
}

/**
 * The check mark on a sort criterion, e.g. "Name", which marks the current
 * one whichever option the keyboard is on.
 */
function checkMark(page: Page, criterion: string) {
  return sortCriteria(page)
    .getByRole("option", { name: criterion })
    .locator(":scope > svg");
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
  await expect(sortSelect(page)).toContainText("24h Change");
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

  await pickSort(page, "Name");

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

  await pickSort(page, "Default Order");

  await expect(page).toHaveURL(/\/$/);
  await expect(gridCoins(page).first()).toHaveText("Bitcoin BTC");

  // Each change is a history entry.
  await page.goBack();

  await expect(page).toHaveURL(/\?sort=name&dir=desc$/);
  await expect(sortSelect(page)).toContainText("Name");
  await expect(gridCoins(page).first()).toHaveText("XRP XRP");
});

test("the sort dropdown works with the keyboard", async ({
  page,
  fakeBinance,
}) => {
  await openDashboard(page, fakeBinance);
  const select = sortSelect(page);
  // The selected option is the one the keyboard is on, as the select-only
  // combobox pattern has it.
  const selected = sortCriteria(page).getByRole("option", { selected: true });

  // ↓ opens it on the current criterion, which carries the check mark.
  await select.focus();
  await page.keyboard.press("ArrowDown");
  await expect(sortCriteria(page)).toBeVisible();
  await expect(select).toHaveAttribute("aria-expanded", "true");
  await expect(selected).toHaveText("Default Order");
  await expect(checkMark(page, "Default Order")).toBeVisible();

  // ↓ moves to the next criterion, which becomes the selected option while
  // the check mark stays on the current one; Enter picks it, in its natural
  // direction.
  await page.keyboard.press("ArrowDown");
  await expect(selected).toHaveText("24h Change");
  await expect(selected).toHaveCount(1);
  await expect(select).toHaveAttribute(
    "aria-activedescendant",
    (await selected.getAttribute("id"))!,
  );
  await expect(checkMark(page, "Default Order")).toBeVisible();
  await expect(checkMark(page, "24h Change")).toBeHidden();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\?sort=change&dir=desc$/);
  await expect(sortCriteria(page)).toBeHidden();
  await expect(select).toContainText("24h Change");
  await expect(select).toBeFocused();
  await expect(gridCoins(page).first()).toHaveText("Dogecoin DOGE");

  // Space opens it too, and ↑/↓ move from the selected criterion.
  await page.keyboard.press("Space");
  await expect(selected).toHaveText("24h Change");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect(selected).toHaveText("Name");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\?sort=name&dir=asc$/);
  await expect(gridCoins(page).first()).toHaveText("Avalanche AVAX");

  // Enter opens it, and Escape closes it without picking.
  await page.keyboard.press("Enter");
  await expect(sortCriteria(page)).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");

  await expect(sortCriteria(page)).toBeHidden();
  await expect(select).toBeFocused();
  await expect(page).toHaveURL(/\?sort=name&dir=asc$/);
});

test("the open sort dropdown floats over the grid without moving it", async ({
  page,
  fakeBinance,
}) => {
  await openDashboard(page, fakeBinance);
  const grid = page.getByRole("list", { name: "Coin Cards" });
  // Scrolled into view first, so the click doesn't scroll the page.
  await sortSelect(page).scrollIntoViewIfNeeded();
  const before = await grid.boundingBox();

  await sortSelect(page).click();
  await expect(sortCriteria(page)).toBeVisible();

  expect(await grid.boundingBox()).toEqual(before);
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
