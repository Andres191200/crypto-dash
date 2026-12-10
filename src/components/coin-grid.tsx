import { CoinCard } from "@/components/coin-card";
import type { CoinCardView } from "@/dashboard/dashboard-model";

/** The grid of Coin Cards, in the order given. */
export function CoinGrid({ cards }: { cards: readonly CoinCardView[] }) {
  return (
    <ul
      aria-label="Coin Cards"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {cards.map((card) => (
        <li key={card.coin.ticker}>
          <CoinCard card={card} />
        </li>
      ))}
    </ul>
  );
}
