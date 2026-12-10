import { CoinCard } from "@/components/coin-card";
import { trackedCoins } from "@/tracked-coins";

export default function DashboardPage() {
  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-screen-2xl items-center px-4 py-4 sm:px-6">
          <h1 className="text-lg font-semibold tracking-tight">crypto-dash</h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 sm:px-6">
        <ul
          aria-label="Coin Cards"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        >
          {trackedCoins.map((coin) => (
            <li key={coin.ticker}>
              <CoinCard coin={coin} />
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
