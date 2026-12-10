import { test as base, type Locator, type Page } from "@playwright/test";
import { FakeBinance } from "./fake-binance";

export { expect } from "@playwright/test";

/**
 * Every test runs against a fresh fake Binance, so the page never talks to
 * the real one and each test controls exactly what the stream delivers.
 */
export const test = base.extend<{ fakeBinance: FakeBinance }>({
  fakeBinance: [
    async ({}, use) => {
      const fake = await FakeBinance.start();
      await use(fake);
      await fake.stop();
    },
    { auto: true },
  ],
});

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
