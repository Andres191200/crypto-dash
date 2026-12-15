# crypto-dash

A public, read-only dashboard showing the live market status of a curated set of cryptocurrencies, priced on the Binance Spot market.

## Market

**Spot Market**:
The Binance market where coins are bought and sold for immediate delivery; the only source of prices in this project.
_Avoid_: Futures, perpetuals, exchange (when meaning the market)

**Symbol**:
A Spot trading pair identified by base and quote asset, e.g. `BTCUSDT`.
_Avoid_: Pair, ticker (when meaning the pair), market

**Quote Asset**:
The asset a Symbol is priced in; always USDT in this project, and shown as USDT, never as USD or `$`.
_Avoid_: Currency, fiat

**Candle**:
The open, high, low, close and volume of a Symbol over one fixed time interval; open until its interval ends, closed after.
_Avoid_: Kline (Binance's wire name), bar

## Dashboard

**24h Volume**:
The amount traded in a Symbol over the rolling 24 hours ending now, always measured in the Quote Asset (USDT) so it is comparable across coins.
_Avoid_: Base volume, trading volume in coins

**Tracked Coin**:
One of the coins the dashboard owner has chosen to display, identified by its ticker (e.g. SOL) and its human name (e.g. Solana); the set is fixed by configuration, not by visitors or by market ranking.
_Avoid_: Watchlist item, favorite, asset

**Default Order**:
The order in which the owner listed the Tracked Coins in configuration; the grid's order until a visitor chooses another.
_Avoid_: Rank, market-cap order

**Coin Card**:
The compact card showing one Tracked Coin's 24-hour stats: last price, 24h change, 24h high/low and volume.
_Avoid_: Tile, widget, normal card

**24h Change**:
The percentage change in a Symbol's price over the rolling 24 hours ending now.
_Avoid_: Daily change, change since midnight

**Featured Coin**:
The Tracked Coin with the highest positive 24h Change at the most recent evaluation; it stays featured until the next evaluation, even if another coin overtakes it in between. If no Tracked Coin is up at evaluation time, there is no Featured Coin: the coin that fell least is never featured.
_Avoid_: Top gainer, top performer, highlighted coin, hero coin

**Featured Card**:
The full-width card at the top of the dashboard presenting the Featured Coin with a Candle chart; it takes the place of that coin's Coin Card, so the Featured Coin never appears twice.
_Avoid_: Hero, banner, big card

## Coin Page

**Coin Page**:
The page of one Tracked Coin, at its own address, presenting only that coin's market data, with a Candle chart over a chosen Chart Range.
_Avoid_: Coin view, coin detail, detail page

**Chart Range**:
The span of time a Coin Page's Candle chart covers (1D, 7D, 1M or 1Y), each drawn with its own fixed Candle interval.
_Avoid_: Period, timeframe, interval (which is one Candle's length)

## Connection

**Connection Status**:
Whether the dashboard is receiving live market data: **Connecting** (the page has not received its feed yet since it loaded), **Live**, **Reconnecting** (trying to restore the feed after a drop) or **Disconnected** (reconnecting has failed for long enough that the data shown should be treated as stale). Whatever the cause, a visitor Binance refuses to serve is simply Disconnected.
_Avoid_: Online/offline, connection state, health
