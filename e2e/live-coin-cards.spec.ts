import { coinCard, expect, stat, test } from "./fixtures";

test("a @ticker message from Binance updates the matching Coin Card", async ({
  page,
  fakeBinance,
}) => {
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

  const solana = coinCard(page, "Solana SOL");
  await expect(stat(solana, "Price")).toHaveText("142.37 USDT");
  await expect(stat(solana, "24h Change")).toHaveText("+3.21%");
  await expect(stat(solana, "24h High")).toHaveText("144.10");
  await expect(stat(solana, "24h Low")).toHaveText("136.02");
  await expect(stat(solana, "24h Volume")).toHaveText("1.2B USDT");

  // Other Coin Cards are still waiting for their own data.
  await expect(stat(coinCard(page, "Bitcoin BTC"), "Price")).toHaveText(
    "Loading",
  );

  fakeBinance.sendTicker("SOLUSDT", {
    c: "141.90000000",
    P: "-0.412",
    h: "144.10000000",
    l: "136.02000000",
    v: "8433000.00000000",
    q: "1180600000.00000000",
  });

  await expect(stat(solana, "Price")).toHaveText("141.90 USDT");
  await expect(stat(solana, "24h Change")).toHaveText("-0.41%");
});
