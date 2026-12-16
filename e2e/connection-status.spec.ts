import type { Locator } from "@playwright/test";
import { coinCard, expect, stat, test } from "./fixtures";

/** How opaque an element looks, counting the opacity of its ancestors. */
function effectiveOpacity(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    let opacity = 1;
    for (let node: Element | null = element; node; node = node.parentElement) {
      opacity *= Number(getComputedStyle(node).opacity);
    }
    return opacity;
  });
}

test("the page claims Live only once its socket opens: until then it is Connecting, with no Reconnecting toast", async ({
  page,
  fakeBinance,
}) => {
  await page.clock.install();
  fakeBinance.refuseConnections();
  await page.goto("/");

  const badge = page.getByRole("status", { name: "Connection Status" });
  // Only values dim while not Live, and before the first socket no card
  // has one: the dim itself is checked once the feed is lost, below.
  await expect(badge).toHaveText("Connecting");

  // The first sockets are refused; the page keeps trying, still Connecting.
  await page.clock.runFor(5_000);
  await expect.poll(() => fakeBinance.refusals).toBeGreaterThanOrEqual(3);
  await expect(badge).toHaveText("Connecting");
  await expect(page.getByText("Reconnecting…")).toBeHidden();

  fakeBinance.acceptConnections();
  await page.clock.runFor(10_000);

  await expect(badge).toHaveText("Live");
});

test("losing the Binance socket shows Reconnecting, then Disconnected with dimmed data, and recovers to Live", async ({
  page,
  fakeBinance,
}) => {
  await page.clock.install();
  await page.goto("/");
  await fakeBinance.waitForStream("solusdt@ticker");
  fakeBinance.sendTicker("SOLUSDT", {
    c: "142.37000000",
    P: "3.205",
    h: "144.10000000",
    l: "136.02000000",
    v: "8432110.12000000",
    q: "1180543210.55000000",
  });

  const badge = page.getByRole("status", { name: "Connection Status" });
  const reconnecting = page.getByText("Reconnecting…");
  const solana = coinCard(page, "Solana SOL");
  const solanaPrice = stat(solana, "Price");
  const solanaPriceValue = solanaPrice.getByText("142.37", { exact: true });
  await expect(solanaPrice).toHaveText("142.37 USDT");
  await expect(badge).toHaveText("Live");
  await expect(reconnecting).toBeHidden();
  await expect.poll(() => effectiveOpacity(solanaPriceValue)).toBe(1);

  fakeBinance.refuseConnections();
  fakeBinance.dropConnections();

  await expect(reconnecting).toBeVisible();
  await expect.poll(() => effectiveOpacity(solanaPriceValue)).toBeLessThan(1);

  await page.clock.runFor(30_000);

  await expect(badge).toHaveText("Disconnected");
  const staleNote = page.getByText(
    /^Can’t reach the live feed\. Showing prices from \d\d:\d\d\. Retrying every 30 seconds\.$/,
  );
  await expect(staleNote).toBeVisible();
  await expect(reconnecting).toBeHidden();
  // The last known numbers stay on screen, dimmed. Only the values dim:
  // labels and units stay whole, and the 24h Change dims to no less than
  // 0.85, so all of them keep 4.5:1 on the card.
  await expect.poll(() => effectiveOpacity(solanaPriceValue)).toBe(0.6);
  await expect(solanaPrice).toHaveText("142.37 USDT");
  expect(await effectiveOpacity(solanaPrice.getByText("USDT"))).toBe(1);
  expect(
    await effectiveOpacity(solana.getByRole("term").filter({ hasText: /^Price$/ })),
  ).toBe(1);
  expect(
    await effectiveOpacity(stat(solana, "24h Change").locator("[data-stale-value]")),
  ).toBe(0.85);

  fakeBinance.acceptConnections();
  await page.clock.runFor(30_000);

  await expect(badge).toHaveText("Live");
  await expect(staleNote).toBeHidden();
  await expect.poll(() => effectiveOpacity(solanaPriceValue)).toBe(1);
});
