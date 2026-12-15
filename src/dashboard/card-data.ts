import type { Stats24h } from "@/dashboard/binance-message";
import type { Clock } from "@/dashboard/clock";
import { formatStats, type CoinStats } from "@/dashboard/format";

/**
 * A coin's 24-hour stats as a Coin Card or a Coin Page shows them: `loading`
 * until its first data arrives, `missing` once it has waited too long,
 * e.g. for a delisted coin, `present` as soon as data arrives.
 */
export type CardData =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "present"; stats: CoinStats };

/** How long a coin's stats wait for their first data before they are missing. */
const MISSING_AFTER_MS = 15_000;

/**
 * The wait for each coin's first data, from when the page loaded: once it
 * is over, a coin still without 24h stats shows them missing.
 */
export type MissingDeadline = {
  /** A coin's stats as shown, from its latest 24h stats, if any. */
  cardData(stats: Stats24h | undefined): CardData;
  /** Lets the deadline pass, by the clock; returns whether it just did. */
  tick(): boolean;
  /** When the deadline passes; `null` once it has. */
  nextTickAt(): number | null;
};

export function createMissingDeadline(clock: Clock): MissingDeadline {
  const missingAt = clock.now() + MISSING_AFTER_MS;
  let waitedTooLong = false;
  return {
    cardData(stats) {
      if (stats) return { state: "present", stats: formatStats(stats) };
      return { state: waitedTooLong ? "missing" : "loading" };
    },
    tick() {
      if (waitedTooLong || clock.now() < missingAt) return false;
      waitedTooLong = true;
      return true;
    },
    nextTickAt: () => (waitedTooLong ? null : missingAt),
  };
}
