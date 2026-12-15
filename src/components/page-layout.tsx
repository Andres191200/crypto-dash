import Link from "next/link";
import type { ReactNode } from "react";
import { ConnectionBadge } from "@/components/connection-badge";
import { LocalTime } from "@/components/local-time";
import { textLinkClassName } from "@/components/text-link";
import type { ConnectionView } from "@/dashboard/connection";

/**
 * The frame of the dashboard and of each Coin Page: a header with the
 * title, the Connection Status badge and, while the feed is Disconnected or
 * slow to connect, a note saying so and how old the prices are, and the
 * cards. Whenever the status is not Live the cards' data is dimmed, so
 * stale numbers never pass as live. While the page is first Connecting
 * the dim is lighter: the snapshot is honest about not being live yet, and
 * every load brightens gently to Live rather than flashing from half
 * opacity.
 *
 * A page other than the dashboard, such as a Coin Page, passes `page`: its
 * wordmark then links back to the dashboard, the page brings its own
 * `<h1>`, and its navigation sits above the cards, never dimmed, since it
 * is not data.
 */
export function PageLayout({
  connection,
  pricesAsOf,
  page,
  children,
}: {
  connection: ConnectionView;
  /** When the prices shown were current, epoch ms; `null` before any data. */
  pricesAsOf: number | null;
  page?: { navigation: ReactNode };
  children: ReactNode;
}) {
  const note = connectionNote(connection, pricesAsOf);
  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto max-w-screen-2xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-4 py-4">
            {page ? (
              <p className="text-lg font-semibold tracking-tight">
                <Link href="/" className={textLinkClassName}>
                  crypto-dash
                </Link>
              </p>
            ) : (
              <h1 className="text-lg font-semibold tracking-tight">
                crypto-dash
              </h1>
            )}
            <ConnectionBadge status={connection.status} />
          </div>
          {/* Always rendered, so the note is announced when it appears. */}
          <div role="status">
            {note && (
              <p className="-mt-1 pb-4 text-xs text-muted tabular-nums sm:text-right">
                {note}
              </p>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 sm:px-6">
        {page && (
          <nav className="mb-6 flex flex-col items-start gap-4">
            {page.navigation}
          </nav>
        )}
        <div
          // State indication: an opacity-only transition, so it stays on
          // the compositor and is kept under reduced motion.
          className={`transition-opacity duration-200 ease-[ease] ${dim(connection)}`}
        >
          {children}
        </div>
      </main>
    </>
  );
}

function dim({ status, dimmed }: ConnectionView): string {
  if (!dimmed) return "";
  // 60% keeps the dimmed values above 4.5:1 on their cards.
  return status === "connecting" ? "opacity-75" : "opacity-60";
}

/**
 * What the header says while the feed is not Live and the badge alone
 * would leave the visitor guessing; `null` when the badge says enough.
 */
function connectionNote(
  { status, stillConnecting }: ConnectionView,
  pricesAsOf: number | null,
): ReactNode {
  const asOf = pricesAsOf !== null && (
    <>
      {" "}
      Showing prices from <LocalTime epochMs={pricesAsOf} />.
    </>
  );
  if (status === "disconnected") {
    return (
      <>
        Can’t reach the live feed.{asOf} Retrying every 30 seconds.
      </>
    );
  }
  if (stillConnecting) {
    return <>Still connecting to the live feed.{asOf}</>;
  }
  return null;
}
