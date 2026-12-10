import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // The shared server evaluation (in seconds): served fresh for 30
    // minutes, regenerated in the background after that, and never older
    // than an hour.
    evaluation: { stale: 300, revalidate: 30 * 60, expire: 60 * 60 },
    // An evaluation some Symbols failed, e.g. a delisted one: still shared,
    // so visitors agree on the Featured Coin, but tried again sooner.
    partialEvaluation: { stale: 60, revalidate: 5 * 60, expire: 10 * 60 },
    // A coin's Candle history at one interval, for the browser: shared by
    // every visitor, yet never older than 2 minutes, less than the shortest
    // Candle interval (5m), so fetched to fill a gap in a chart it does.
    candleHistory: { stale: 30, revalidate: 60, expire: 2 * 60 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
