import type { ReactNode } from "react";
import { ConnectionBadge } from "@/components/connection-badge";
import type { DashboardView } from "@/dashboard/dashboard-model";

/**
 * The page frame: a header with the title and the Connection Status badge,
 * and the cards. Whenever the status is not Live the cards' data is dimmed,
 * so stale numbers never pass as live. While the page is first Connecting
 * the dim is lighter: the snapshot is honest about not being live yet, and
 * every load brightens gently to Live rather than flashing from half
 * opacity.
 */
export function DashboardLayout({
  connection,
  children,
}: {
  connection: DashboardView["connection"];
  children: ReactNode;
}) {
  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <h1 className="text-lg font-semibold tracking-tight">crypto-dash</h1>
          <ConnectionBadge status={connection.status} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 sm:px-6">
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

function dim({ status, dimmed }: DashboardView["connection"]): string {
  if (!dimmed) return "";
  return status === "connecting" ? "opacity-75" : "opacity-50";
}
