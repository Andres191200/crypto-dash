import { NextResponse, type NextRequest } from "next/server";
import { readCoinPageAddress } from "@/coin-page/coin-page-address";

/**
 * Settles a Coin Page's address before anything renders, so each answer
 * gets its real HTTP status: a page rendered for a ticker outside the
 * prerendered ones streams from a shell, too late for its status to change.
 * Another spelling of a Tracked Coin's ticker redirects to its lowercase
 * address, keeping the query, and a ticker that is not a Tracked Coin's is
 * not found.
 */
export function proxy(request: NextRequest) {
  const ticker = decodeURIComponent(
    request.nextUrl.pathname.slice("/coins/".length),
  );
  const address = readCoinPageAddress(ticker);
  switch (address.kind) {
    case "coin":
      return NextResponse.next();
    case "redirect": {
      const url = request.nextUrl.clone();
      url.pathname = address.to;
      return NextResponse.redirect(url, 308);
    }
    case "unknown":
      // No route answers this path, so Next.js renders its not-found page
      // with a 404.
      return NextResponse.rewrite(new URL("/_not-found", request.url));
  }
}

export const config = {
  matcher: "/coins/:ticker",
};
