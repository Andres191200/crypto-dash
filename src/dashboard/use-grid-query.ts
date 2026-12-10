"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sameGridQuery, type GridQuery } from "@/dashboard/dashboard-model";
import { readGridQuery, writeGridQuery } from "@/dashboard/grid-query-url";

/**
 * Keystrokes closer together than this are one search: they share a
 * history entry, so the back button steps through searches, not letters.
 */
const TYPING_PAUSE_MS = 1_000;

/**
 * The visitor's grid query, kept in the URL. It starts from the URL, so a
 * shared link applies on the first paint. Each change pushes a history
 * entry, except that a search typed in one go updates its entry in place;
 * back and forward bring the query of their entry back.
 *
 * The query is held in state rather than read from `useSearchParams` on
 * every render: Next.js updates that hook in a transition, which would lag
 * behind a controlled search input.
 */
export function useGridQuery(): [GridQuery, (next: GridQuery) => void] {
  const searchParams = useSearchParams();
  const [query, setQueryState] = useState(() => readGridQuery(searchParams));
  /** When the visitor last edited the search, epoch ms. */
  const lastSearchEditAt = useRef(-Infinity);

  useEffect(() => {
    const followHistory = () => {
      lastSearchEditAt.current = -Infinity;
      setQueryState(readGridQuery(new URLSearchParams(window.location.search)));
    };
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, []);

  function setQuery(next: GridQuery) {
    if (sameGridQuery(query, next)) return;
    const now = Date.now();
    const searchEdit = sameGridQuery({ ...query, search: next.search }, next);
    const stillTyping =
      searchEdit && now - lastSearchEditAt.current < TYPING_PAUSE_MS;
    lastSearchEditAt.current = searchEdit ? now : -Infinity;

    const params = new URLSearchParams(window.location.search);
    writeGridQuery(params, next);
    const search = params.toString();
    const url = search ? `?${search}` : window.location.pathname;
    if (stillTyping) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    setQueryState(next);
  }

  return [query, setQuery];
}
