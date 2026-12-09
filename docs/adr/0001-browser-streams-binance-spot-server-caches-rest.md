# Browsers stream from Binance Spot; the server only makes cached REST calls

Live market data never passes through our server. Each visitor's browser opens its own WebSocket to Binance's public Spot market streams (`data-stream.binance.vision`). The Next.js server talks to Binance only through a few public REST calls whose results are cached: it picks the Featured Coin from the 24-hour tickers and fetches that coin's Candle history. The cache entry revalidates in the background after 30 minutes and hard-expires after 1 hour, so every visitor sees the same Featured Coin and the first paint already includes its chart.

We rejected a server-side streaming relay because the data is public and needs no API key. Streaming in the browser keeps the server free of long-lived upstream connections, reconnects and Binance's forced 24-hour disconnects. We let the server make the REST calls, rather than having each browser pick the Featured Coin on its own timer, so that the choice is consistent across visitors.

## Considered Options

- **Server relay (one upstream WebSocket fanned out over SSE/WebSocket):** rejected for the stateful-server complexity above.
- **Fully client-side (the browser also chooses the Featured Coin):** rejected because each visitor could see a different Featured Coin, and the first paint would have no chart.
- **USDⓈ-M Futures streams (`fstream.binance.com/market/...`):** rejected; perpetual prices track Spot only via funding, and visitors expect the Spot price.

## Consequences

- **The server must be hosted outside the US.** Binance answers US IPs, including US cloud regions, with HTTP 451. Railway EU West is the intended target.
- Visitors whose own IP Binance blocks get no live data and see the Disconnected status. This is accepted as a known limitation.
- Each browser manages its own reconnects, ping/pong and the 24-hour disconnect.
