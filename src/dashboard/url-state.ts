"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Hands the URL's query parameters to `onNavigate` whenever back or
 * forward moves to another history entry.
 */
export function useHistoryNavigation(
  onNavigate: (params: URLSearchParams) => void,
): void {
  const navigated = useEffectEvent(() =>
    onNavigate(new URLSearchParams(window.location.search)),
  );
  useEffect(() => {
    const followHistory = () => navigated();
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, []);
}

/**
 * Writes into the URL's query parameters, keeping the others, as a new
 * history entry, or in place of the current one with `replace`. A query
 * left empty leaves a plain path.
 */
export function updateUrl(
  write: (params: URLSearchParams) => void,
  { replace = false }: { replace?: boolean } = {},
): void {
  const params = new URLSearchParams(window.location.search);
  write(params);
  const search = params.toString();
  const url = search ? `?${search}` : window.location.pathname;
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}
