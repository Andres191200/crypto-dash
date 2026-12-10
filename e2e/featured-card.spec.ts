import type { TickerFields } from "./fake-binance";
import {
  coinCard,
  expect,
  featuredCard,
  resetEvaluation,
  stat,
  test,
} from "./fixtures";

/** A 24-hour ticker for a coin trading around `price` with a 24h Change. */
function ticker(price: string, changePercent: string): TickerFields {
  return {
    c: price,
    P: changePercent,
    h: price,
    l: price,
    v: "1000000.00000000",
    q: "250000000.00000000",
  };
}

const ALL_SYMBOLS = [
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
const redDay: Record<string, TickerFields> = Object.fromEntries(
  ALL_SYMBOLS.map((symbol) => [symbol, ticker("10.00000000", "-1.500")]),
);

/** A market where SOL is the top gainer and a few others are up too. */
const solLeads: Record<string, TickerFields> = {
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

test("the first paint shows the Featured Card for the top positive coin", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);

  // Without the app's JavaScript bundles the page never hydrates or opens
  // the stream: it shows only what the server rendered.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/");

  const featured = featuredCard(page);
  await expect(featured).toBeVisible();
  await expect(featured.getByRole("heading", { level: 2 })).toHaveText(
    "Solana SOL",
  );
  await expect(featured.getByText("Featured", { exact: true })).toBeVisible();
  await expect(stat(featured, "Price")).toHaveText("142.37 USDT");

  // The grid is seeded from the same snapshot, without the Featured Coin.
  const coinCards = page
    .getByRole("list", { name: "Coin Cards" })
    .getByRole("listitem");
  await expect(coinCards).toHaveCount(15);
  await expect(coinCard(page, "Solana SOL")).toHaveCount(0);
  await expect(stat(coinCard(page, "Bitcoin BTC"), "Price")).toHaveText(
    "47,432.18 USDT",
  );

  // One request per Symbol, never a multi-Symbol one.
  expect(fakeBinance.tickerRequests.toSorted()).toEqual(ALL_SYMBOLS.toSorted());
});

test("the Featured Card shows the Featured badge, its 24h Change, Featured since and the live stats", async ({
  browser,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  const context = await browser.newContext({ timezoneId: "Asia/Tokyo" });
  const page = await context.newPage();

  const before = Date.now();
  await page.goto("/");
  const after = Date.now();

  const featured = featuredCard(page);
  await expect(featured.getByText("Featured", { exact: true })).toBeVisible();
  await expect(featured.getByTestId("featured-change")).toHaveText("+7.81%");

  // "Featured since" is the evaluation time in the visitor's time zone.
  const tokyoTime = (ms: number) =>
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Tokyo",
    }).format(ms);
  await expect(featured.getByText(/^Featured since/)).toHaveText(
    new RegExp(`^Featured since (${tokyoTime(before)}|${tokyoTime(after)})$`),
  );

  await expect(stat(featured, "Price")).toHaveText("142.37 USDT");
  await expect(stat(featured, "24h Change")).toHaveText("+7.81%");
  await expect(stat(featured, "24h High")).toHaveText("144.10");
  await expect(stat(featured, "24h Low")).toHaveText("131.02");
  await expect(stat(featured, "24h Volume")).toHaveText("1.2B USDT");

  // The Featured Card follows the live stream, and stays featured even
  // when its 24h Change turns negative.
  await fakeBinance.waitForStream("solusdt@ticker");
  fakeBinance.sendTicker("SOLUSDT", {
    ...solLeads.SOLUSDT,
    c: "128.80000000",
    P: "-2.513",
  });
  await expect(stat(featured, "Price")).toHaveText("128.80 USDT");
  await expect(featured.getByTestId("featured-change")).toHaveText("-2.51%");
  await expect(featured.getByRole("heading", { level: 2 })).toHaveText(
    "Solana SOL",
  );
  await context.close();
});

test("a red day renders no Featured Card and all 16 Coin Cards", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(redDay);

  await page.goto("/");

  await expect(
    page.getByRole("list", { name: "Coin Cards" }).getByRole("listitem"),
  ).toHaveCount(16);
  await expect(stat(coinCard(page, "Solana SOL"), "24h Change")).toHaveText(
    "-1.50%",
  );
  await expect(featuredCard(page)).toHaveCount(0);
});

/** Later in the day: SOL has cooled off and DOGE leads. */
const dogeLeads: Record<string, TickerFields> = {
  ...solLeads,
  SOLUSDT: ticker("133.50000000", "1.400"),
  DOGEUSDT: ticker("0.18120000", "9.600"),
};

test("the evaluation is shared: a reload is served from the server's cache", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/");
  await expect(featuredCard(page).getByRole("heading")).toHaveText("Solana SOL");

  fakeBinance.setTickers(dogeLeads);
  await page.reload();

  await expect(featuredCard(page).getByRole("heading")).toHaveText("Solana SOL");
  expect(fakeBinance.tickerRequests).toHaveLength(16);
});

test("a Symbol that fails is left out of the evaluation, which is not cached", async ({
  page,
  fakeBinance,
}) => {
  // SOLUSDT answers 400 "Invalid symbol.", like a delisted Symbol.
  const withoutSol = { ...solLeads };
  delete withoutSol.SOLUSDT;
  fakeBinance.setTickers(withoutSol);
  await page.goto("/");

  await expect(featuredCard(page).getByRole("heading")).toHaveText(
    "Dogecoin DOGE",
  );
  // SOL's Coin Card waits for the stream.
  await expect(stat(coinCard(page, "Solana SOL"), "Price")).toHaveText(
    "Loading",
  );

  fakeBinance.setTickers(solLeads);
  await page.reload();

  await expect(featuredCard(page).getByRole("heading")).toHaveText("Solana SOL");
});

test("with Binance unreachable there is no evaluation, and that is not cached", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setRestUnreachable(true);
  await page.goto("/");

  await expect(
    page.getByRole("list", { name: "Coin Cards" }).getByRole("listitem"),
  ).toHaveCount(16);
  await expect(featuredCard(page)).toHaveCount(0);

  fakeBinance.setRestUnreachable(false);
  fakeBinance.setTickers(solLeads);
  await page.reload();

  await expect(featuredCard(page).getByRole("heading")).toHaveText("Solana SOL");
});

test("an open tab picks up a new evaluation without a reload", async ({
  page,
  request,
  fakeBinance,
}) => {
  await page.clock.install();
  fakeBinance.setTickers(solLeads);
  await page.goto("/");
  await expect(featuredCard(page).getByRole("heading")).toHaveText("Solana SOL");

  // The next evaluation finds DOGE leading.
  fakeBinance.setTickers(dogeLeads);
  await resetEvaluation(request);
  await page.clock.runFor("05:00");

  await expect(featuredCard(page).getByRole("heading")).toHaveText(
    "Dogecoin DOGE",
  );
  // The previous Featured Coin is back in its place in the grid.
  await expect(
    page
      .getByRole("list", { name: "Coin Cards" })
      .getByRole("listitem")
      .getByRole("heading", { level: 2 }),
  ).toHaveText([
    "Bitcoin BTC",
    "Ethereum ETH",
    "BNB BNB",
    "Solana SOL",
    "XRP XRP",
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
});
