"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  readCandleInterval,
  writeCandleInterval,
} from "@/dashboard/candle-interval-url";
import type { CandleInterval } from "@/dashboard/dashboard-model";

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

  useEffect(() => {
    const followHistory = () =>
      setIntervalState(
        readCandleInterval(new URLSearchParams(window.location.search)),
      );
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, []);

  function selectInterval(next: CandleInterval) {
    if (next === interval) return;
    const params = new URLSearchParams(window.location.search);
    writeCandleInterval(params, next);
    const search = params.toString();
    window.history.pushState(
      null,
      "",
      search ? `?${search}` : window.location.pathname,
    );
    setIntervalState(next);
  }

  return [interval, selectInterval];
}
