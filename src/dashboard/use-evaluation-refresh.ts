"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** How often an open page re-requests the server evaluation. */
const REFRESH_EVERY_MS = 5 * 60_000;

/**
 * Re-requests the server evaluation every few minutes, so a long-open tab
 * follows new evaluations. Refreshing re-renders the server components,
 * which hand the current evaluation down as props; client state is kept.
 */
export function useEvaluationRefresh(): void {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), REFRESH_EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);
}
