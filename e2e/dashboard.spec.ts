import { expect, test } from "./fixtures";

test("shows a Coin Card for each of the 16 Tracked Coins in Default Order", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "crypto-dash" }),
  ).toBeVisible();

  const coinCards = page
    .getByRole("list", { name: "Coin Cards" })
    .getByRole("listitem");
  await expect(coinCards).toHaveCount(16);

  await expect(coinCards.getByRole("heading", { level: 2 })).toHaveText([
    "Bitcoin BTC",
    "Ethereum ETH",
    "BNB BNB",
    "Solana SOL",
    "XRP XRP",
    "Dogecoin DOGE",
    "Cardano ADA",
    "TRON TRX",
    "Avalanche AVAX",
    "Chainlink LINK",
    "Polkadot DOT",
    "Litecoin LTC",
    "Sui SUI",
    "NEAR Protocol NEAR",
    "Cosmos ATOM",
    "Uniswap UNI",
  ]);

  const bitcoin = coinCards.first();
  // The logo is decorative: the coin's name sits beside it.
  await expect(bitcoin.getByTestId("coin-logo").locator("svg")).toBeVisible();
  for (const stat of ["Price", "24h Change", "24h High", "24h Low", "24h Volume"]) {
    await expect(bitcoin.getByText(stat, { exact: true })).toBeVisible();
  }
});
