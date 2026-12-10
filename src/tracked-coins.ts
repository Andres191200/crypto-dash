import ada from "@web3icons/core/svgs/tokens/branded/ADA.svg.js";
import atom from "@web3icons/core/svgs/tokens/branded/ATOM.svg.js";
import avax from "@web3icons/core/svgs/tokens/branded/AVAX.svg.js";
import bnb from "@web3icons/core/svgs/tokens/branded/BNB.svg.js";
import btc from "@web3icons/core/svgs/tokens/branded/BTC.svg.js";
import doge from "@web3icons/core/svgs/tokens/branded/DOGE.svg.js";
import dot from "@web3icons/core/svgs/tokens/branded/DOT.svg.js";
import eth from "@web3icons/core/svgs/tokens/branded/ETH.svg.js";
import link from "@web3icons/core/svgs/tokens/branded/LINK.svg.js";
import ltc from "@web3icons/core/svgs/tokens/branded/LTC.svg.js";
import near from "@web3icons/core/svgs/tokens/branded/NEAR.svg.js";
import sol from "@web3icons/core/svgs/tokens/branded/SOL.svg.js";
import sui from "@web3icons/core/svgs/tokens/branded/SUI.svg.js";
import trx from "@web3icons/core/svgs/tokens/branded/TRX.svg.js";
import uni from "@web3icons/core/svgs/tokens/branded/UNI.svg.js";
import xrp from "@web3icons/core/svgs/tokens/branded/XRP.svg.js";

/** The Quote Asset every Tracked Coin is priced in on the Spot Market. */
export const QUOTE_ASSET = "USDT";

/**
 * The Tracked Coins as the owner lists them. The order of this list is the
 * Default Order; changing the set of coins is a one-place edit here.
 */
const configuredCoins = [
  { ticker: "BTC", name: "Bitcoin", logo: btc },
  { ticker: "ETH", name: "Ethereum", logo: eth },
  { ticker: "BNB", name: "BNB", logo: bnb },
  { ticker: "SOL", name: "Solana", logo: sol },
  { ticker: "XRP", name: "XRP", logo: xrp },
  { ticker: "DOGE", name: "Dogecoin", logo: doge },
  { ticker: "ADA", name: "Cardano", logo: ada },
  { ticker: "TRX", name: "TRON", logo: trx },
  { ticker: "AVAX", name: "Avalanche", logo: avax },
  { ticker: "LINK", name: "Chainlink", logo: link },
  { ticker: "DOT", name: "Polkadot", logo: dot },
  { ticker: "LTC", name: "Litecoin", logo: ltc },
  { ticker: "SUI", name: "Sui", logo: sui },
  { ticker: "NEAR", name: "NEAR Protocol", logo: near },
  { ticker: "ATOM", name: "Cosmos", logo: atom },
  { ticker: "UNI", name: "Uniswap", logo: uni },
] as const satisfies readonly { ticker: string; name: string; logo: string }[];

export type Ticker = (typeof configuredCoins)[number]["ticker"];

/** A Spot trading pair, e.g. `BTCUSDT`. */
export type CoinSymbol = `${Ticker}${typeof QUOTE_ASSET}`;

export type TrackedCoin = {
  ticker: Ticker;
  /** The coin's human name, e.g. Solana. */
  name: string;
  /** The coin's branded logo as SVG markup. */
  logo: string;
  symbol: CoinSymbol;
};

/** The Tracked Coins in Default Order. */
export const trackedCoins: readonly TrackedCoin[] = configuredCoins.map(
  (coin) => ({ ...coin, symbol: `${coin.ticker}${QUOTE_ASSET}` }),
);

/** Whether `value` is a Tracked Coin's Symbol, e.g. read off the wire. */
export function isCoinSymbol(value: unknown): value is CoinSymbol {
  return trackedCoins.some((coin) => coin.symbol === value);
}
