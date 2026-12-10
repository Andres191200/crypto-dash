import type { TickerFields } from "./fake-binance";

/** Market fixtures: the 24-hour tickers the fake Binance serves. */

/** A 24-hour ticker for a coin trading around `price` with a 24h Change. */
export function ticker(price: string, changePercent: string): TickerFields {
  return {
    c: price,
    P: changePercent,
    h: price,
    l: price,
    v: "1000000.00000000",
    q: "250000000.00000000",
  };
}

export const ALL_SYMBOLS = [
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
];

/** Every Tracked Coin down on the day. */
export const redDay: Record<string, TickerFields> = Object.fromEntries(
  ALL_SYMBOLS.map((symbol) => [symbol, ticker("10.00000000", "-1.500")]),
);

/**
 * A market where SOL, up the most, is the Featured Coin, and a few others
 * are up too.
 */
export const solLeads: Record<string, TickerFields> = {
  ...redDay,
  BTCUSDT: ticker("47432.18000000", "1.204"),
  SOLUSDT: {
    c: "142.37000000",
    P: "7.810",
    h: "144.10000000",
    l: "131.02000000",
    v: "8432110.12000000",
    q: "1180543210.55000000",
  },
  DOGEUSDT: ticker("0.17345000", "5.020"),
};

/** Later in the day: SOL has cooled off and DOGE leads. */
export const dogeLeads: Record<string, TickerFields> = {
  ...solLeads,
  SOLUSDT: ticker("133.50000000", "1.400"),
  DOGEUSDT: ticker("0.18120000", "9.600"),
};
