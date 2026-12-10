import { defineConfig, devices } from "@playwright/test";
import {
  FAKE_BINANCE_REST_URL,
  FAKE_BINANCE_WS_URL,
} from "./e2e/fake-binance";

const port = Number(process.env.PORT ?? 3100);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  // Each test starts its own fake Binance on one fixed port, which the app
  // is configured with, so tests run one at a time.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Tests run against the production standalone server, as in Docker.
    command: "npm run build && npm start",
    env: {
      HOSTNAME: "localhost",
      PORT: String(port),
      BINANCE_WS_URL: FAKE_BINANCE_WS_URL,
      BINANCE_REST_URL: FAKE_BINANCE_REST_URL,
      // Enables the test-only route that drops the cached evaluation.
      E2E: "1",
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
