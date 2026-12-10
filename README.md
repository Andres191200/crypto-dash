# crypto-dash

## Configuration

Read at request time, so one build runs anywhere:

| Variable         | Default                            | Purpose                                         |
| ---------------- | ---------------------------------- | ----------------------------------------------- |
| `BINANCE_WS_URL` | `wss://data-stream.binance.vision` | Base URL of Binance's Spot market-data streams. |

The end-to-end tests point it at a fake Binance (`e2e/fake-binance.ts`).
