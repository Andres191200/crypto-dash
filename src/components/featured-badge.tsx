/**
 * The "Featured" pill marking the Featured Coin, wherever it is presented:
 * Lifted Slate inside a static rainbow ring, its text in the Featured colour.
 * The ring takes the 2px the padding gives up, so the pill keeps its size.
 */
export function FeaturedBadge() {
  return (
    <span className="featured-ring rounded-full px-2 text-xs font-semibold tracking-wide text-featured uppercase">
      Featured
    </span>
  );
}
