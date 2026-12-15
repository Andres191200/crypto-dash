import { describe, expect, test } from "vitest";
import { readCoinPagePath } from "@/coin-page/coin-page-address";

describe("a Coin Page's address, as it is requested", () => {
  test("names a Tracked Coin at its lowercase address", () => {
    expect(readCoinPagePath("/coins/sol")).toMatchObject({
      kind: "coin",
      coin: { ticker: "SOL" },
    });
  });

  test("redirects from another spelling, even percent-encoded", () => {
    expect(readCoinPagePath("/coins/%53ol")).toEqual({
      kind: "redirect",
      to: "/coins/sol",
    });
  });

  test("names no coin when the ticker is not a Tracked Coin's", () => {
    expect(readCoinPagePath("/coins/foo")).toEqual({ kind: "unknown" });
  });

  test("names no coin when the ticker is not valid percent-encoding", () => {
    expect(readCoinPagePath("/coins/%E0")).toEqual({ kind: "unknown" });
    expect(readCoinPagePath("/coins/%")).toEqual({ kind: "unknown" });
  });
});
