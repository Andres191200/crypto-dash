# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: portfolio reviewers.** Recruiters, hiring managers and engineers judging whether the owner can build a polished, real-time web app. They open the public URL (often from a CV or a repository link), look at it for a short while on desktop or phone, and may read the code and CI afterwards. When their needs and a casual visitor's needs pull apart, the reviewer wins.

**Scenario they judge it by: the market visitor.** Anyone who wants the live status of a handful of well-known cryptocurrencies at a glance, with no account and no setup. The product is judged on how well it serves this person, so their user stories (spec, issue #2) stay binding.

**Secondary: the owner.** The owner configures the Tracked Coins, deploys the app and reads its logs.

## Product Purpose

crypto-dash is a public, read-only dashboard that shows the live market status of 16 Tracked Coins priced on the Binance Spot Market in USDT. It is a portfolio piece: success means a reviewer comes away convinced of the owner's craft in real-time UI, failure handling and engineering discipline, because the dashboard really does work as a live market view.

## Positioning

Most crypto dashboards are either a dense table or a copy of an exchange's interface. crypto-dash is different in two ways:

1. **The market's standout coin is impossible to miss.** The Featured Coin (highest positive 24h Change at the latest evaluation) gets a full-width Featured Card with a live Candle chart. On a day when no coin is up, nothing is featured: the dashboard never celebrates a falling coin.
2. **It is honest about liveness.** Connection Status is always visible, and whenever the feed is not Live, the data is dimmed, so stale numbers never pass as current.

## Operating Context

- Each visitor's browser streams directly from Binance's public Spot WebSocket. The server only makes cached REST calls, so every visitor sees the same Featured Coin and the first paint already includes its chart (ADR 0001).
- Visitors whose IP Binance refuses see the Disconnected status. This is accepted and must fail honestly, not look frozen.
- Long-open tabs are expected: Binance forces a reconnect every 24 hours, and the Featured Card picks up new evaluations without a reload.
- The dashboard's search, sort and Candle interval, and a Coin Page's Chart Range, live in the URL, so any view can be shared and reproduced.

## Capabilities and Constraints

- v1 is shipped: Featured Card with a Candle chart (5m / 15m / 30m / 1h, the Featured Card's always covering the last 24 hours), a grid of Coin Cards (last price, 24h Change, 24h high/low, 24h Volume), grid search and sort with a live re-sort at most once a minute, Connection Status (Connecting / Live / Reconnecting / Disconnected), per-section error boundaries and a global error page.
- Public, read-only, no accounts, English only, dark theme only.
- The Quote Asset is always shown as USDT, never as `$` or USD.
- The dashboard's search and sort apply to the grid only; they never move, hide or alter the Featured Card.
- The vocabulary in `GLOSSARY.md` is binding in the UI and in the code (Tracked Coin, Featured Coin, Featured Card, Coin Card, Connection Status, Candle and so on), including its "Avoid" terms.
- Stack: Next.js 16, React 19, Tailwind CSS 4, TradingView Lightweight Charts, Sonner for toasts, branded coin logos from `@web3icons/core`. The app runs as a Docker container and is meant to be hosted outside the US (Railway EU West).
- Phase 2 is shipped (issue #13): each Tracked Coin has a Coin Page at `/coins/<ticker>`, reached from its Coin Card or the Featured Card's "View <TICKER> →" link. Another spelling of a ticker redirects to the lowercase address, and anything else under `/coins/` is a 404. A Coin Page shows the coin's live 24-hour stats, the Featured badge when it is the Featured Coin, and a large Candle chart over a Chart Range (1D by default, 7D, 1M or 1Y, each at its own fixed Candle interval, with that range's change, high and low beside it at any range but 1D). A full-width search moves between Coin Pages at the same Chart Range. On the dashboard the sort control is a custom dropdown sharing its panel with that search, and the Featured badge was redesigned.
- A Coin Page is not a trading view: there is no interval selector on it, and the dashboard's Candle interval does not carry over to it.

## Brand Commitments

- The product name is "crypto-dash".
- The TradingView attribution logo stays on the chart, and the attribution in `NOTICE` must be kept (Lightweight Charts licence).
- The coin logos are the coins' own branded marks.

## Evidence on Hand

- The v1 spec with 70 user stories: GitHub issue #2.
- The Phase 2 (Coin Page) spec with 33 user stories: GitHub issue #13.
- Architecture decision: `docs/adr/0001-browser-streams-binance-spot-server-caches-rest.md`.
- Domain language: `GLOSSARY.md`.
- Engineering proof: CI runs lint, typecheck, unit tests, end-to-end tests against a fake Binance (`e2e/fake-binance.ts`) and a Docker build.
- None of the following exist, and none may be invented: testimonials, user counts, traffic figures, press coverage or performance benchmarks.

## Product Principles

1. **Never present stale data as live.** When data is uncertain, say so visibly.
2. **Stable over twitchy.** The page should not rearrange itself while someone is reading it: the Featured Coin holds until the next evaluation, and live sorts move at most once a minute.
3. **One centrepiece, then the rest.** The Featured Coin is the story; the grid is the reference.
4. **Fail locally and honestly.** One broken part never takes the page down, and missing data looks different from loading data.
5. **Craft is the argument.** Every state, including loading, empty, error and disconnected, gets the same care as the happy path, because reviewers look there.

## Accessibility & Inclusion

The target is WCAG 2.2 AA. That covers contrast, full keyboard operation, screen-reader-friendly announcement of live data and Connection Status, and honoring reduced-motion preferences (for example on the card glides and Featured Card swaps). Direction is never shown by green or red alone: the 24h Change always carries its sign.
