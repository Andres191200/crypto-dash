"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { sameGridQuery, type GridQuery } from "@/dashboard/dashboard-model";
import { readGridQuery, writeGridQuery } from "@/dashboard/grid-query-url";
import { updateUrl, useHistoryNavigation } from "@/dashboard/url-state";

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

  useHistoryNavigation((params) => {
    lastSearchEditAt.current = -Infinity;
    setQueryState(readGridQuery(params));
  });

  function setQuery(next: GridQuery) {
    if (sameGridQuery(query, next)) return;
    const now = Date.now();
    const searchEdit = sameGridQuery({ ...query, search: next.search }, next);
    const stillTyping =
      searchEdit && now - lastSearchEditAt.current < TYPING_PAUSE_MS;
    lastSearchEditAt.current = searchEdit ? now : -Infinity;

    updateUrl((params) => writeGridQuery(params, next), {
      replace: stillTyping,
    });
    setQueryState(next);
  }

  return [query, setQuery];
}
