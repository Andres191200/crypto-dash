"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  readCandleInterval,
  writeCandleInterval,
} from "@/dashboard/candle-interval-url";
import type { CandleInterval } from "@/dashboard/dashboard-model";
import { updateUrl, useHistoryNavigation } from "@/dashboard/url-state";

/**
 * The Featured Card's Candle interval, kept in the URL. It starts from the
 * URL, so a shared link shows the same chart; each switch pushes a history
 * entry, and back and forward bring their entry's interval back.
 */
export function useCandleInterval(): [
  CandleInterval,
  (next: CandleInterval) => void,
] {
  const searchParams = useSearchParams();
  const [interval, setIntervalState] = useState(() =>
    readCandleInterval(searchParams),
  );

  useHistoryNavigation((params) => setIntervalState(readCandleInterval(params)));

  function selectInterval(next: CandleInterval) {
    if (next === interval) return;
    updateUrl((params) => writeCandleInterval(params, next));
    setIntervalState(next);
  }

  return [interval, selectInterval];
}
