import { describe, expect, test } from "vitest";
import { trackedCoins } from "@/tracked-coins";

describe("Tracked Coin configuration", () => {
  test("lists the 16 Tracked Coins in Default Order", () => {
    expect(trackedCoins.map((coin) => coin.ticker)).toEqual([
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
    ]);
  });

  test("has 16 unique tickers", () => {
    expect(new Set(trackedCoins.map((coin) => coin.ticker)).size).toBe(16);
  });

  test("gives every Tracked Coin a human name and an SVG logo", () => {
    for (const coin of trackedCoins) {
      expect(coin.name.trim(), coin.ticker).not.toBe("");
      expect(coin.logo, coin.ticker).toMatch(/^<svg[\s\S]*<\/svg>\s*$/);
    }
  });

  test("names each coin the way a visitor knows it", () => {
    const names = Object.fromEntries(
      trackedCoins.map((coin) => [coin.ticker, coin.name]),
    );
    expect(names).toMatchObject({
      BTC: "Bitcoin",
      ETH: "Ethereum",
      SOL: "Solana",
      DOGE: "Dogecoin",
      ATOM: "Cosmos",
    });
  });

  test("derives each Symbol as the ticker priced in USDT", () => {
    expect(trackedCoins.map((coin) => coin.symbol)).toEqual([
      "BTCUSDT",
      "ETHUSDT",
      "BNBUSDT",
      "SOLUSDT",
      "XRPUSDT",
      "DOGEUSDT",
      "ADAUSDT",
      "TRXUSDT",
      "AVAXUSDT",
      "LINKUSDT",
      "DOTUSDT",
      "LTCUSDT",
      "SUIUSDT",
      "NEARUSDT",
      "ATOMUSDT",
      "UNIUSDT",
    ]);
  });
});
