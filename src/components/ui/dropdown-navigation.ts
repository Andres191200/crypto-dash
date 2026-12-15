/**
 * Where a key moves the active option of a `Dropdown`'s list of `count`
 * options, from `active`: ↓ and ↑ step, stopping at either end, and Home
 * and End jump to it; `null` for any other key. A control whose Home and
 * End belong to its text, such as a search box, passes only ↓ and ↑.
 */
export function movedActive(
  key: string,
  active: number,
  count: number,
): number | null {
  const last = count - 1;
  switch (key) {
    case "ArrowDown":
      return Math.min(active + 1, last);
    case "ArrowUp":
      return Math.max(active - 1, 0);
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}
