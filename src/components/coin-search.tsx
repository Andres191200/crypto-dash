"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import type { ChartRange } from "@/coin-page/chart-range";
import { coinPageHref } from "@/coin-page/coin-page-address";
import {
  nextCoinSearch,
  startCoinSearch,
  type CoinSearchEvent,
} from "@/coin-page/coin-search";
import { CoinLogo } from "@/components/coin-card";
import { controlClassName } from "@/components/control";
import { SearchIcon } from "@/components/search-icon";
import { Dropdown, DropdownItem } from "@/components/ui/dropdown";
import { trackedCoins, type TrackedCoin } from "@/tracked-coins";

/** The keys the open search's list answers to. */
const LIST_KEYS = ["ArrowDown", "ArrowUp", "Enter", "Escape"];

/** The element id of the search's result at `index`. */
function optionId(searchId: string, index: number): string {
  return `${searchId}-option-${index}`;
}

/**
 * The Coin Page's search, an editable combobox that moves between Coin
 * Pages. It shows the current coin; focusing it selects its text, so
 * typing replaces it and lists the Tracked Coins that match, as the
 * dashboard's search does. ↑/↓ move, Enter picks, Escape closes the list
 * and shows the current coin again; clicking the box lists every coin.
 * Picking a coin opens its Coin Page at the same Chart Range, as a new
 * history entry.
 *
 * Without a `chartRange`, as in the static shell, it only shows the coin.
 */
export function CoinSearch({
  coin,
  chartRange,
}: {
  coin: TrackedCoin;
  chartRange: ChartRange | null;
}) {
  const router = useRouter();
  const id = useId();
  const labelId = `${id}-label`;
  const inputId = `${id}-input`;
  const listId = `${id}-list`;

  const [search, setSearch] = useState(() =>
    startCoinSearch(trackedCoins, coin.ticker),
  );
  const { open, active } = search;

  function send(event: CoinSearchEvent) {
    if (!chartRange) return;
    const next = nextCoinSearch(search, event);
    setSearch(next);
    if (next.goTo) router.push(coinPageHref(next.goTo.ticker, chartRange));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!LIST_KEYS.includes(event.key)) return;
    event.preventDefault();
    send({ type: "key", key: event.key });
  }

  // The active coin stays in view as the keyboard moves down a long list.
  useEffect(() => {
    if (!open || active === null) return;
    document
      .getElementById(optionId(id, active))
      ?.scrollIntoView({ block: "nearest" });
  }, [id, open, active]);

  return (
    <Dropdown
      open={open}
      listId={listId}
      labelledBy={labelId}
      emptyMessage={open ? search.emptyMessage : null}
      className="w-full"
      trigger={
        <>
          <label id={labelId} htmlFor={inputId} className="sr-only">
            Search coins
          </label>
          <SearchIcon />
          <input
            id={inputId}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={
              open && active !== null ? optionId(id, active) : undefined
            }
            placeholder="Search by name or ticker"
            autoComplete="off"
            spellCheck={false}
            readOnly={!chartRange}
            value={search.text}
            onMouseDown={(event) => {
              // Focus by hand, so the press doesn't drop a caret into the
              // text that focusing selected.
              if (document.activeElement === event.currentTarget) return;
              event.preventDefault();
              event.currentTarget.focus();
            }}
            onFocus={(event) => event.currentTarget.select()}
            onClick={() => {
              if (!open) send({ type: "open" });
            }}
            onChange={(event) =>
              send({ type: "type", text: event.target.value })
            }
            onKeyDown={onKeyDown}
            onBlur={() => send({ type: "leave" })}
            className={`${controlClassName} w-full pr-3 pl-9 placeholder:text-muted`}
          />
        </>
      }
    >
      {search.results.map((result, index) => (
        <DropdownItem
          key={result.coin.ticker}
          id={optionId(id, index)}
          selected={result.current}
          active={index === active}
          onSelect={() => send({ type: "pick", index })}
          onHighlight={() => send({ type: "highlight", index })}
        >
          <span className="flex items-center gap-3">
            <CoinLogo coin={result.coin} className="size-6" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{result.coin.name}</span>
              <span className="font-mono text-xs text-muted">
                {result.coin.ticker}
              </span>
            </span>
          </span>
        </DropdownItem>
      ))}
    </Dropdown>
  );
}
