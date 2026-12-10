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
  const solanaPrice = stat(coinCard(page, "Solana SOL"), "Price");
  await expect(solanaPrice).toHaveText("142.37 USDT");
  await expect(badge).toHaveText("Live");
  await expect(reconnecting).toBeHidden();
  await expect.poll(() => effectiveOpacity(solanaPrice)).toBe(1);

  fakeBinance.refuseConnections();
  fakeBinance.dropConnections();

  await expect(reconnecting).toBeVisible();
  await expect.poll(() => effectiveOpacity(solanaPrice)).toBeLessThan(1);

  await page.clock.runFor(30_000);

  await expect(badge).toHaveText("Disconnected");
  await expect(reconnecting).toBeHidden();
  await expect.poll(() => effectiveOpacity(solanaPrice)).toBeLessThan(1);
  // The last known numbers stay on screen, dimmed.
  await expect(solanaPrice).toHaveText("142.37 USDT");

  fakeBinance.acceptConnections();
  await page.clock.runFor(30_000);

  await expect(badge).toHaveText("Live");
  await expect.poll(() => effectiveOpacity(solanaPrice)).toBe(1);
});
