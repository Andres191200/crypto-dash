"use client";

import { ErrorPage } from "@/components/error-page";
import "./globals.css";

/**
 * Catches an error in the root layout itself. It replaces the root layout,
 * so it brings its own document and the theme's styles.
 */
export default function GlobalError() {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>crypto-dash</title>
        <ErrorPage />
      </body>
    </html>
  );
}
