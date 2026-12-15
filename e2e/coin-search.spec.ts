import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { solLeads } from "./markets";

/** The Coin Page's search box. */
function coinSearch(page: Page) {
  return page.getByRole("combobox", { name: "Search coins" });
}

/** The Coin Page's search results. */
function results(page: Page) {
  return page.getByRole("listbox", { name: "Search coins" });
}

test("the search sits full width at the top of the Coin Page, showing the current coin", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/coins/sol");

  const box = coinSearch(page);
  await expect(box).toHaveValue("Solana (SOL)");
  // Above "← Back to dashboard", and as wide as the page's column.
  const back = page.getByRole("link", { name: "Back to dashboard" });
  const [boxArea, backArea, column] = await Promise.all([
    box.boundingBox(),
    back.boundingBox(),
    page.getByRole("main").boundingBox(),
  ]);
  expect(boxArea!.y).toBeLessThan(backArea!.y);
  // The column's own padding is 16px on a phone and 24px from 640px.
  expect(boxArea!.width).toBeGreaterThanOrEqual(column!.width - 48);
});

test("typing “eth” and picking ETH opens /coins/eth with the Chart Range kept; back returns to SOL", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/coins/sol?range=7d");
  await fakeBinance.waitForStream("solusdt@ticker");

  const box = coinSearch(page);
  // Focusing the box selects its text, so typing replaces it.
  await box.click();
  await page.keyboard.type("eth");
  await expect(box).toHaveValue("eth");

  const eth = results(page).getByRole("option", { name: /Ethereum/ });
  await expect(eth).toContainText("ETH");
  // Results show no prices.
  await expect(results(page)).not.toContainText("USDT");
  await eth.click();

  await expect(page).toHaveURL(/\/coins\/eth\?range=7d$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Ethereum ETH",
  );
  await expect(coinSearch(page)).toHaveValue("Ethereum (ETH)");

  await page.goBack();
  await expect(page).toHaveURL(/\/coins\/sol\?range=7d$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Solana SOL",
  );
});

test("the list marks the current coin, and the keyboard picks a coin", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/coins/sol");
  await fakeBinance.waitForStream("solusdt@ticker");

  const box = coinSearch(page);
  await box.focus();
  await page.keyboard.press("ArrowDown");
  await expect(results(page)).toBeVisible();
  await expect(
    results(page).getByRole("option", { selected: true }),
  ).toContainText("Solana");

  // From SOL, down to XRP.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/coins\/xrp$/);
});

test("Escape restores the current coin, and a search with no match says so", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/coins/sol");
  await fakeBinance.waitForStream("solusdt@ticker");

  const box = coinSearch(page);
  await box.click();
  await page.keyboard.type("pepe");
  await expect(page.getByText("No coins match")).toBeVisible();

  await page.keyboard.press("Escape");

  await expect(box).toHaveValue("Solana (SOL)");
  await expect(results(page)).toBeHidden();
  await expect(page).toHaveURL(/\/coins\/sol$/);
});

test("the dashboard's own search still only filters the grid, with no list", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/");

  await expect(page.getByRole("searchbox", { name: "Search coins" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Search coins" })).toHaveCount(0);
});
