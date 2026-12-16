import {
  candleChart,
  coinCard,
  expect,
  featuredCard,
  resetEvaluation,
  stat,
  test,
} from "./fixtures";
import { ALL_SYMBOLS, dogeLeads, redDay, solLeads } from "./markets";

test("the first paint shows the Featured Card for the top positive coin, with its Candle chart", async ({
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
  // The snapshot is not live data: the page claims Live only once its
  // socket opens.
  await expect(
    page.getByRole("status", { name: "Connection Status" }),
  ).toHaveText("Connecting");

  // The chart's 96 15m Candles are in the server's HTML, in a box of fixed
  // height, so the chart is drawn in place as soon as the page hydrates.
  const chart = candleChart(page);
  await expect(chart).toBeVisible();
  await expect(chart).toHaveAttribute("data-candle-count", "96");
  expect((await chart.boundingBox())?.height).toBeGreaterThan(200);
  expect(fakeBinance.candleRequests).toEqual(["SOLUSDT"]);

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

test("the Featured Card shows the Featured badge, its 24h Change, when it was the biggest 24h gain and the live stats", async ({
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

  // "Biggest 24h gain as of" is the evaluation time in the visitor's time zone.
  const tokyoTime = (ms: number) =>
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Tokyo",
    }).format(ms);
  await expect(featured.getByText(/^Biggest 24h gain as of/)).toHaveText(
    new RegExp(
      `^Biggest 24h gain as of (${tokyoTime(before)}|${tokyoTime(after)})$`,
    ),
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
  await expect(stat(featured, "24h Change")).toHaveText("−2.51%");
  await expect(featured.getByRole("heading", { level: 2 })).toHaveText(
    "Solana SOL",
  );
  await context.close();
});

test("the Featured badge is a Lifted Slate pill in the Featured colour, ringed by a static 2px rainbow border", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(solLeads);
  await page.goto("/");

  const badge = featuredCard(page).getByText("Featured", { exact: true });
  await expect(badge).toBeVisible();
  const style = await badge.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      color: computed.color,
      textTransform: computed.textTransform,
      fontWeight: computed.fontWeight,
      fontSize: computed.fontSize,
      borderWidth: computed.borderTopWidth,
      borderRadius: computed.borderTopLeftRadius,
      backgroundImage: computed.backgroundImage,
      backgroundClip: computed.backgroundClip,
      animationName: computed.animationName,
    };
  });

  // #e879f9 text: 6.55:1 on the #1c212c fill, AA for small text.
  expect(style.color).toBe("rgb(232, 121, 249)");
  expect(style.textTransform).toBe("uppercase");
  expect(style.fontWeight).toBe("600");
  expect(style.fontSize).toBe("12px");
  expect(style.borderWidth).toBe("2px");
  // Still a full pill.
  expect(parseFloat(style.borderRadius)).toBeGreaterThan(1000);
  // The fill (Lifted Slate) is painted inside the padding box; the gradient
  // shows only through the transparent border.
  expect(style.backgroundImage).toBe(
    "linear-gradient(rgb(28, 33, 44), rgb(28, 33, 44)), " +
      "linear-gradient(90deg, rgb(255, 77, 77), rgb(255, 216, 77), rgb(77, 255, 136), rgb(77, 166, 255), rgb(184, 77, 255))",
  );
  expect(style.backgroundClip).toBe("padding-box, border-box");
  // The border is static.
  expect(style.animationName).toBe("none");
});

test("a red day renders no Featured Card, says why, and shows all 16 Coin Cards", async ({
  page,
  fakeBinance,
}) => {
  fakeBinance.setTickers(redDay);

  await page.goto("/");

  await expect(
    page.getByRole("list", { name: "Coin Cards" }).getByRole("listitem"),
  ).toHaveCount(16);
  await expect(stat(coinCard(page, "Solana SOL"), "24h Change")).toHaveText(
    "−1.50%",
  );
  await expect(featuredCard(page)).toHaveCount(0);
  // The Featured Card's place says why it is empty, rather than vanish.
  await expect(
    page
      .getByRole("region", { name: "Featured Coin" })
      .getByText("No coin is up over 24h, so none is featured."),
  ).toBeVisible();
});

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

test("a Symbol that fails is left out of the evaluation, which is still shared by every visitor", async ({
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
  // The market is evaluated once: one request per Symbol, one history.
  expect(fakeBinance.tickerRequests).toHaveLength(16);
  expect(fakeBinance.candleRequests).toEqual(["DOGEUSDT"]);

  // The partial evaluation is cached (for a shorter time than a complete
  // one), so the next visitor sees the same Featured Coin.
  fakeBinance.setTickers(solLeads);
  await page.reload();

  await expect(featuredCard(page).getByRole("heading")).toHaveText(
    "Dogecoin DOGE",
  );
  expect(fakeBinance.tickerRequests).toHaveLength(16);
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
  // The stream opens once the page has hydrated, and with it the page's
  // timer that re-requests the evaluation; advancing the clock before that
  // would start the timer after the jump.
  await fakeBinance.waitForStream("solusdt@ticker");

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
