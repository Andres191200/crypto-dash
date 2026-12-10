"use client";

import { useEffect, type CSSProperties } from "react";
import { toast, Toaster } from "sonner";

const RECONNECTING_TOAST = "reconnecting";

/**
 * The floating "Reconnecting…" toast with a spinner, shown only while
 * `reconnecting` is set. It is persistent: a loading toast never times out.
 */
export function ReconnectingToast({ reconnecting }: { reconnecting: boolean }) {
  useEffect(() => {
    if (!reconnecting) return;
    toast.loading("Reconnecting…", {
      id: RECONNECTING_TOAST,
      dismissible: false,
    });
    return () => {
      toast.dismiss(RECONNECTING_TOAST);
    };
  }, [reconnecting]);

  // Sonner's own enter and exit (opacity and transform, 400 ms ease, in and
  // out through the bottom edge) are used as they are; see globals.css for
  // the reduced-motion variant.
  return (
    <Toaster
      theme="dark"
      position="bottom-center"
      style={
        {
          "--width": "13rem",
          "--border-radius": "9999px",
          "--normal-bg": "var(--color-surface-raised)",
          "--normal-border": "var(--color-border)",
          "--normal-text": "var(--color-foreground)",
        } as CSSProperties
      }
      toastOptions={{ className: "justify-center" }}
    />
  );
}
