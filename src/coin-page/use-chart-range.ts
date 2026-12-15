"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  readChartRange,
  writeChartRange,
  type ChartRange,
} from "@/coin-page/chart-range";
import { updateUrl, useHistoryNavigation } from "@/dashboard/url-state";

/**
 * The Coin Page's Chart Range, kept in the URL as `range`. It starts from
 * the URL, so a shared link shows the same chart; each switch pushes a
 * history entry, and back and forward bring their entry's Chart Range back.
 */
export function useChartRange(): [ChartRange, (next: ChartRange) => void] {
  const searchParams = useSearchParams();
  const [range, setRangeState] = useState(() => readChartRange(searchParams));

  useHistoryNavigation((params) => setRangeState(readChartRange(params)));

  function selectRange(next: ChartRange) {
    if (next === range) return;
    updateUrl((params) => writeChartRange(params, next));
    setRangeState(next);
  }

  return [range, selectRange];
}
