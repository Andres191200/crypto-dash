import type { ConnectionStatus } from "@/dashboard/dashboard-model";

const looks: Record<ConnectionStatus, { label: string; className: string }> = {
  // Neutral, not alarming: every page load passes through it.
  connecting: {
    label: "Connecting",
    className: "border-border bg-surface text-muted",
  },
  live: { label: "Live", className: "border-up/30 bg-up/10 text-up" },
  reconnecting: {
    label: "Reconnecting",
    className: "border-border bg-surface text-muted",
  },
  disconnected: {
    label: "Disconnected",
    className: "border-down/30 bg-down/10 text-down",
  },
};

/** The header's always-visible Connection Status badge. */
export function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  const { label, className } = looks[status];
  return (
    <p
      role="status"
      aria-label={`Connection Status: ${label}`}
      // State indication: the colour eases between states; the label swaps
      // at once so it is never unreadable.
      className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-[color,background-color,border-color] duration-200 ease-[ease] ${className}`}
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full bg-current transition-[background-color] duration-200 ease-[ease]"
      />
      {label}
    </p>
  );
}
