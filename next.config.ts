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
