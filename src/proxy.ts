import { NextResponse, type NextRequest } from "next/server";
import { readCoinPagePath } from "@/coin-page/coin-page-address";

/**
 * Settles a Coin Page's address before anything renders, so each answer
 * gets its real HTTP status: a page rendered for a ticker outside the
 * prerendered ones streams from a shell, too late for its status to change.
 * Another spelling of a Tracked Coin's ticker redirects to its lowercase
 * address, keeping the query, and a ticker that is not a Tracked Coin's, or
 * not even valid percent-encoding, is not found.
 */
export function proxy(request: NextRequest) {
  const address = readCoinPagePath(request.nextUrl.pathname);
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
  // Next.js reads the matcher at build time, so it is spelled out here
  // rather than taken from the Coin Pages' address prefix.
  matcher: "/coins/:ticker",
};
