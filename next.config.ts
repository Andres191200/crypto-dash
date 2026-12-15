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
    // A Candle history's lifetime depends on its Candle interval; see
    // CANDLE_HISTORY_LIFE in src/server/evaluation.ts.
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
